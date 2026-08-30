/**
 * Helius — primary data source (RPC, DAS, getTokenLargestAccounts, transactions).
 * Rate-limited. Never pull full holders; top accounts only.
 */

import { RATE_LIMITS } from "@/lib/config";
import { heliusRpcUrl } from "@/lib/env";
import { RateLimiter, withRetry } from "@/lib/rate-limit";

const limiter = new RateLimiter(RATE_LIMITS.heliusRps);

type RpcError = { status?: number; message: string };

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const url = heliusRpcUrl();
  if (!url) {
    const err: RpcError = { message: "Helius is not configured" };
    throw err;
  }
  await limiter.acquire();
  return withRetry(async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (!res.ok) {
      const err: RpcError = { status: res.status, message: `Helius HTTP ${res.status}` };
      throw err;
    }
    const body = (await res.json()) as { result?: T; error?: { message: string } };
    if (body.error) throw new Error(body.error.message);
    return body.result as T;
  });
}

export type SignatureInfo = {
  signature: string;
  slot: number;
  blockTime: number | null;
  err: unknown;
};

export type LargestAccount = {
  address: string;
  amount: string;
  decimals: number;
  uiAmount: number | null;
  uiAmountString: string;
};

export async function getSignaturesForAddress(
  address: string,
  limit = 15,
): Promise<SignatureInfo[]> {
  return rpc<SignatureInfo[]>("getSignaturesForAddress", [address, { limit }]);
}

export async function getTransaction(signature: string): Promise<HeliusParsedTx | null> {
  return rpc<HeliusParsedTx | null>("getTransaction", [
    signature,
    { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
  ]);
}

export async function getTokenLargestAccounts(mint: string): Promise<LargestAccount[]> {
  const result = await rpc<{ value: LargestAccount[] }>("getTokenLargestAccounts", [mint]);
  return result?.value ?? [];
}

type ParsedAccount = {
  value?: Array<{
    data?: { parsed?: { info?: { owner?: string } } };
  } | null>;
};

/** Resolve token-account → owner wallet in one RPC (canonical identity). */
export async function getTokenAccountOwners(tokenAccounts: string[]): Promise<Map<string, string>> {
  if (tokenAccounts.length === 0) return new Map();
  const result = await rpc<ParsedAccount>("getMultipleAccounts", [
    tokenAccounts,
    { encoding: "jsonParsed" },
  ]);
  const map = new Map<string, string>();
  tokenAccounts.forEach((acct, i) => {
    const owner = result?.value?.[i]?.data?.parsed?.info?.owner;
    map.set(acct, owner ?? acct);
  });
  return map;
}

export type HeliusParsedTx = {
  blockTime?: number | null;
  slot?: number;
  meta?: {
    preTokenBalances?: TokenBalance[];
    postTokenBalances?: TokenBalance[];
    err?: unknown;
  } | null;
  transaction?: {
    message?: {
      accountKeys?: Array<{ pubkey: string } | string>;
    };
  };
};

type TokenBalance = {
  mint: string;
  owner?: string;
  uiTokenAmount?: { uiAmount?: number | null; uiAmountString?: string };
};

export type TokenDelta = {
  mint: string;
  owner: string;
  pre: number;
  post: number;
  delta: number;
};

export function extractTokenDeltas(tx: HeliusParsedTx, wallet: string): TokenDelta[] {
  const pre = tx.meta?.preTokenBalances ?? [];
  const post = tx.meta?.postTokenBalances ?? [];
  const byKey = new Map<string, { mint: string; owner: string; pre: number; post: number }>();

  for (const b of pre) {
    const owner = b.owner ?? wallet;
    const key = `${b.mint}:${owner}`;
    byKey.set(key, {
      mint: b.mint,
      owner,
      pre: b.uiTokenAmount?.uiAmount ?? 0,
      post: 0,
    });
  }
  for (const b of post) {
    const owner = b.owner ?? wallet;
    const key = `${b.mint}:${owner}`;
    const existing = byKey.get(key) ?? {
      mint: b.mint,
      owner,
      pre: 0,
      post: 0,
    };
    existing.post = b.uiTokenAmount?.uiAmount ?? 0;
    byKey.set(key, existing);
  }

  return [...byKey.values()]
    .map((x) => ({ ...x, delta: x.post - x.pre }))
    .filter((x) => x.owner === wallet && x.delta !== 0 && x.mint);
}

export function isHeliusConfigured(): boolean {
  return Boolean(heliusRpcUrl());
}
