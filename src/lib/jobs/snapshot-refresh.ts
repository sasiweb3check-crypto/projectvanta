/**
 * Snapshot refresher for active tokens only. Append-only. Never overwrite history.
 */

import { ACTIVE_TOKEN_STAGES } from "@/lib/config";
import { getPrisma } from "@/lib/db";
import { buyPressureFromPair, fetchTokenPairs, pickPrimaryPair } from "@/lib/clients/dexscreener";
import { markOpenTrades } from "@/lib/pipeline/paper-exec";

export async function runSnapshotRefresh() {
  const db = getPrisma();
  const tokens = await db.token.findMany({
    where: { lifecycleStage: { in: [...ACTIVE_TOKEN_STAGES] } },
    orderBy: { firstSeenAt: "desc" },
    take: 15,
  });

  let written = 0;
  for (const token of tokens) {
    try {
      const pairs = await fetchTokenPairs(token.mint);
      const pair = pickPrimaryPair(pairs);
      if (!pair) continue;
      await db.snapshot.create({
        data: {
          tokenId: token.id,
          price: pair.priceUsd ? Number(pair.priceUsd) : null,
          marketCap: pair.marketCap ?? pair.fdv ?? null,
          volume5m: pair.volume?.m5 ?? null,
          volume1h: pair.volume?.h1 ?? null,
          volume24h: pair.volume?.h24 ?? null,
          liquidity: pair.liquidity?.usd ?? null,
          buyPressure: buyPressureFromPair(pair),
          safetyFlags: { noPair: false },
          source: "dexscreener",
        },
      });
      written += 1;
    } catch (err) {
      console.error("snapshot-refresh failed", token.mint, err);
    }
  }

  const marks = await markOpenTrades();
  return { tokens: tokens.length, written, paperMarks: marks.marked };
}
