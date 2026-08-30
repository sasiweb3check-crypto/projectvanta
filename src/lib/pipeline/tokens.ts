/**
 * Token pipeline start order (cost control):
 * 1. Source wallet activity discovers a token → create Token
 * 2. Immediate lightweight validation (DexScreener + safety flags)
 * 3. Top holders only (later job)
 * Full holder dumps are never the default.
 */

import type { TokenLifecycle } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { buyPressureFromPair, fetchTokenPairs, pickPrimaryPair } from "@/lib/clients/dexscreener";
import { fetchJupiterPrice } from "@/lib/clients/jupiter";

export async function discoverToken(params: {
  mint: string;
  discoveredByWalletId?: string;
}) {
  const db = getPrisma();
  return db.token.upsert({
    where: { mint: params.mint },
    create: {
      mint: params.mint,
      lifecycleStage: "NEW",
      discoveredByWalletId: params.discoveredByWalletId,
    },
    update: {},
  });
}

export async function validateToken(tokenId: string) {
  const db = getPrisma();
  const token = await db.token.findUnique({ where: { id: tokenId } });
  if (!token) throw new Error("token not found");

  await db.token.update({
    where: { id: tokenId },
    data: { lifecycleStage: "VALIDATING" },
  });

  const pairs = await fetchTokenPairs(token.mint);
  const pair = pickPrimaryPair(pairs);

  let price = pair?.priceUsd ? Number(pair.priceUsd) : null;
  if (price == null) {
    try {
      price = await fetchJupiterPrice(token.mint);
    } catch {
      // Jupiter is optional — never a hard dependency.
    }
  }

  const marketCap = pair?.marketCap ?? pair?.fdv ?? null;
  const liquidity = pair?.liquidity?.usd ?? null;
  const createdAt = pair?.pairCreatedAt ? new Date(pair.pairCreatedAt) : token.createdAt;

  const safetyFlags = {
    noPair: !pair,
    lowLiquidity: liquidity != null && liquidity < 2000,
    unknownMc: marketCap == null,
  };

  const nextStage: TokenLifecycle = !pair
    ? "REJECTED"
    : liquidity != null && liquidity < 400
      ? "REJECTED"
      : "ACTIVE";

  await db.token.update({
    where: { id: tokenId },
    data: {
      symbol: pair?.baseToken.symbol ?? token.symbol,
      name: pair?.baseToken.name ?? token.name,
      createdAt,
      lifecycleStage: nextStage,
      metadata: {
        ...((token.metadata as Record<string, unknown>) ?? {}),
        dexId: pair?.dexId,
        pairAddress: pair?.pairAddress,
        lastValidatedAt: new Date().toISOString(),
      },
    },
  });

  await db.snapshot.create({
    data: {
      tokenId,
      price,
      marketCap,
      volume5m: pair?.volume?.m5 ?? null,
      volume1h: pair?.volume?.h1 ?? null,
      volume24h: pair?.volume?.h24 ?? null,
      liquidity,
      buyPressure: buyPressureFromPair(pair),
      safetyFlags,
      source: "dexscreener",
    },
  });

  return { tokenId, stage: nextStage, price, marketCap, liquidity };
}

export async function latestSnapshot(tokenId: string) {
  return getPrisma().snapshot.findFirst({
    where: { tokenId },
    orderBy: { timestamp: "desc" },
  });
}

export async function listTokens() {
  return getPrisma().token.findMany({
    orderBy: { firstSeenAt: "desc" },
    take: 100,
    include: {
      scores: { orderBy: { timestamp: "desc" }, take: 1 },
      snapshots: { orderBy: { timestamp: "desc" }, take: 1 },
      calls: { orderBy: { calledAt: "desc" }, take: 1 },
    },
  });
}

export async function getTokenDetail(id: string) {
  return getPrisma().token.findUnique({
    where: { id },
    include: {
      scores: { orderBy: { timestamp: "desc" }, take: 20 },
      snapshots: { orderBy: { timestamp: "desc" }, take: 20 },
      alphaEvents: { orderBy: { timestamp: "desc" }, take: 40, include: { wallet: true } },
      calls: { orderBy: { calledAt: "desc" }, take: 10 },
      holderSnapshots: {
        orderBy: [{ snapshotAt: "desc" }, { rank: "asc" }],
        take: 20,
        include: { wallet: true },
      },
    },
  });
}
