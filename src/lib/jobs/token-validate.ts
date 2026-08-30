/**
 * Lightweight token validation + first Snapshot. DexScreener first, Jupiter optional.
 */

import { getPrisma } from "@/lib/db";
import { validateToken } from "@/lib/pipeline/tokens";

export async function runTokenValidate() {
  const db = getPrisma();
  const pending = await db.token.findMany({
    where: { lifecycleStage: { in: ["NEW", "VALIDATING"] } },
    orderBy: { firstSeenAt: "asc" },
    take: 8,
  });

  const results = [];
  for (const token of pending) {
    try {
      results.push(await validateToken(token.id));
    } catch (err) {
      results.push({
        tokenId: token.id,
        error: err instanceof Error ? err.message : "validate failed",
      });
    }
  }
  return { processed: pending.length, results };
}
