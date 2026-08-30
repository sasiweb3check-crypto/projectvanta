/**
 * Independent confluence detector → Notification + optional Call candidate.
 * Uses independent_confluence, not raw wallet count.
 */

import { getPrisma } from "@/lib/db";
import { computeIndependentConfluence, type ConfluenceWallet } from "@/lib/pipeline/confluence";
import { recentEventsForToken } from "@/lib/pipeline/alpha-events";

export async function runConfluenceDetector() {
  const db = getPrisma();
  const tokens = await db.token.findMany({
    where: { lifecycleStage: { in: ["ACTIVE", "WATCH", "CALLED"] } },
    orderBy: { firstSeenAt: "desc" },
    take: 20,
  });

  let alerts = 0;
  for (const token of tokens) {
    const events = await recentEventsForToken(token.id, 6);
    const intel = events.filter((e) => e.eventType === "INTELLIGENCE_BUY");
    if (intel.length < 2) continue;

    const tokenAgeHours = token.createdAt
      ? (Date.now() - token.createdAt.getTime()) / 3600_000
      : null;
    const wallets: ConfluenceWallet[] = intel.map((e) => {
      const meta = (e.metadata ?? {}) as {
        clusterId?: string;
        fundingId?: string;
        bundleId?: string;
      };
      return {
        walletId: e.walletId,
        qualityScore: e.qualityAtTime ?? e.wallet.qualityScore ?? 40,
        confidence: e.wallet.confidence ?? 0.2,
        sampleSize: e.wallet.sampleSize,
        sizeUsd: e.valueUsd ?? 0,
        timestamp: e.timestamp.getTime(),
        clusterId: meta.clusterId ?? null,
        fundingId: meta.fundingId ?? null,
        bundleId: meta.bundleId ?? null,
        tokenAgeHoursAtEntry: tokenAgeHours,
      };
    });

    const result = computeIndependentConfluence(wallets);
    if (result.independentConfluence < 18 || result.eligibleCount < 2) continue;

    const recent = await db.notification.findFirst({
      where: {
        type: "INTELLIGENCE_CONFLUENCE",
        tokenId: token.id,
        createdAt: { gte: new Date(Date.now() - 30 * 60_000) },
      },
    });
    if (recent) continue;

    await db.notification.create({
      data: {
        type: "INTELLIGENCE_CONFLUENCE",
        tokenId: token.id,
        payload: {
          rawConfluence: result.rawConfluence,
          independentConfluence: result.independentConfluence,
          eligibleCount: result.eligibleCount,
          confidence: result.confidence,
        },
      },
    });
    alerts += 1;
  }

  return { scanned: tokens.length, alerts };
}
