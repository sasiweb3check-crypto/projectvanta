/**
 * Call creation with full source-to-call attribution.
 * Every Call stores contributing source_wallets, intelligence_wallets,
 * triggering AlphaEvents, and the feature vector at call time.
 */

import { CALL_THRESHOLDS } from "@/lib/config";
import { getPrisma } from "@/lib/db";
import { recentEventsForToken } from "@/lib/pipeline/alpha-events";
import { latestSnapshot } from "@/lib/pipeline/tokens";

export async function maybeCreateCall(tokenId: string, scoreId: string) {
  const db = getPrisma();
  const [token, score, snap, events, openCall] = await Promise.all([
    db.token.findUnique({ where: { id: tokenId } }),
    db.score.findUnique({ where: { id: scoreId } }),
    latestSnapshot(tokenId),
    recentEventsForToken(tokenId, 12),
    db.call.findFirst({
      where: { tokenId, status: { in: ["CANDIDATE", "WATCH", "OPEN"] } },
      orderBy: { calledAt: "desc" },
    }),
  ]);
  if (!token || !score) return null;

  const sourceWalletIds = [
    ...new Set(events.filter((e) => e.isSource).map((e) => e.walletId)),
  ];
  const intelligenceWalletIds = [
    ...new Set(
      events
        .filter((e) => !e.isSource && e.eventType === "INTELLIGENCE_BUY")
        .map((e) => e.walletId),
    ),
  ];
  const alphaEventIds = events.slice(0, 20).map((e) => e.id);

  const watchOrCall =
    score.finalScore >= CALL_THRESHOLDS.callScore &&
    score.sourceAlpha + score.independentConfluence >= CALL_THRESHOLDS.minSourceAlphaOrConfluence
      ? "OPEN"
      : score.finalScore >= CALL_THRESHOLDS.watchScore
        ? "WATCH"
        : null;

  if (!watchOrCall) return null;

  if (openCall) {
    // Do not overwrite history. Only promote CANDIDATE/WATCH → OPEN.
    if (openCall.status === "WATCH" && watchOrCall === "OPEN") {
      return db.call.update({
        where: { id: openCall.id },
        data: { status: "OPEN" },
      });
    }
    return openCall;
  }

  const call = await db.call.create({
    data: {
      tokenId,
      entryPrice: snap?.price ?? null,
      entryMc: snap?.marketCap ?? null,
      score: score.finalScore,
      breakdown: score.breakdown ?? {},
      sourceWalletIds,
      intelligenceWalletIds,
      alphaEventIds,
      status: watchOrCall === "OPEN" ? "OPEN" : "WATCH",
    },
  });

  await db.token.update({
    where: { id: tokenId },
    data: { lifecycleStage: watchOrCall === "OPEN" ? "CALLED" : "WATCH" },
  });

  await db.notification.create({
    data: {
      type: "CALL_CREATED",
      tokenId,
      payload: {
        callId: call.id,
        status: call.status,
        score: call.score,
        sourceWalletIds,
        intelligenceWalletIds,
      },
    },
  });

  return call;
}

export async function listCalls() {
  return getPrisma().call.findMany({
    orderBy: { calledAt: "desc" },
    take: 80,
    include: { token: true },
  });
}
