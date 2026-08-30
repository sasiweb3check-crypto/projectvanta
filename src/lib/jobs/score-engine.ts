/**
 * AlphaEvent → Feature Engine → Score update, then optional Call candidate.
 */

import { ACTIVE_TOKEN_STAGES } from "@/lib/config";
import { getPrisma } from "@/lib/db";
import { scoreToken } from "@/lib/pipeline/score-token";
import { maybeCreateCall } from "@/lib/pipeline/calls";

export async function runScoreEngine() {
  const db = getPrisma();
  const tokens = await db.token.findMany({
    where: { lifecycleStage: { in: [...ACTIVE_TOKEN_STAGES] } },
    orderBy: { firstSeenAt: "desc" },
    take: 12,
  });

  const results = [];
  for (const token of tokens) {
    try {
      const score = await scoreToken(token.id);
      const call = await maybeCreateCall(token.id, score.id);
      results.push({ tokenId: token.id, scoreId: score.id, finalScore: score.finalScore, callId: call?.id ?? null });
    } catch (err) {
      results.push({
        tokenId: token.id,
        error: err instanceof Error ? err.message : "score failed",
      });
    }
  }
  return { processed: tokens.length, results };
}
