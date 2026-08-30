/**
 * Pull only top holders / relevant wallets (getTokenLargestAccounts first).
 * Then run prioritization. Do NOT dump full holders.
 */

import { ACTIVE_TOKEN_STAGES } from "@/lib/config";
import { getPrisma } from "@/lib/db";
import { isHeliusConfigured } from "@/lib/clients/helius";
import { fetchTopHolders } from "@/lib/pipeline/holders";

export async function runTopHolders() {
  if (!isHeliusConfigured()) {
    return { skipped: true, reason: "HELIUS_API_KEY missing" };
  }
  const db = getPrisma();
  const tokens = await db.token.findMany({
    where: { lifecycleStage: { in: [...ACTIVE_TOKEN_STAGES] } },
    orderBy: { firstSeenAt: "desc" },
    take: 6,
  });
  const results = [];
  for (const token of tokens) {
    try {
      results.push(await fetchTopHolders(token.id));
    } catch (err) {
      results.push({
        tokenId: token.id,
        error: err instanceof Error ? err.message : "holders failed",
      });
    }
  }
  return { skipped: false, processed: tokens.length, results };
}
