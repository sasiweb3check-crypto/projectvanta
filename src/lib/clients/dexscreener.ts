/**
 * DexScreener — free pairs, volume, liquidity, price. Used for lightweight token validation.
 */

import { RATE_LIMITS } from "@/lib/config";
import { RateLimiter, withRetry } from "@/lib/rate-limit";

const limiter = new RateLimiter(RATE_LIMITS.dexscreenerRps);

export type DexPair = {
  chainId: string;
  dexId: string;
  pairAddress: string;
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; name: string; symbol: string };
  priceUsd?: string;
  fdv?: number;
  marketCap?: number;
  liquidity?: { usd?: number };
  volume?: { m5?: number; h1?: number; h24?: number };
  txns?: { m5?: { buys: number; sells: number }; h1?: { buys: number; sells: number } };
  pairCreatedAt?: number;
};

export async function fetchTokenPairs(mint: string): Promise<DexPair[]> {
  await limiter.acquire();
  return withRetry(async () => {
    const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${mint}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) {
      const err = Object.assign(new Error(`DexScreener HTTP ${res.status}`), { status: res.status });
      throw err;
    }
    const body = (await res.json()) as { pairs?: DexPair[] | null };
    const pairs = (body.pairs ?? []).filter((p) => p.chainId === "solana");
    return pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0));
  });
}

export function pickPrimaryPair(pairs: DexPair[]): DexPair | null {
  return pairs[0] ?? null;
}

export function buyPressureFromPair(pair: DexPair | null): number | null {
  const tx = pair?.txns?.h1;
  if (!tx) return null;
  const total = tx.buys + tx.sells;
  if (total <= 0) return null;
  return tx.buys / total;
}
