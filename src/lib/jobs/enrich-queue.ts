/**
 * Selective enrichment queue — respects priority.
 * Priority 0: ignore. 1: lightweight. 2/3: PnL / deep intelligence only.
 * Promotion to ENRICHED+ requires quality_score + confidence + sample_size.
 */

import { getPrisma } from "@/lib/db";
import { computeWalletQuality } from "@/lib/pipeline/quality";
import { promoteStage } from "@/lib/pipeline/wallets";

export async function runEnrichQueue() {
  const db = getPrisma();
  const candidates = await db.wallet.findMany({
    where: {
      enrichmentPriority: { gte: 2 },
      stage: { in: ["OBSERVED", "RELEVANT", "ENRICHED"] },
      source: null,
    },
    orderBy: [{ enrichmentPriority: "desc" }, { lastSeen: "desc" }],
    take: 15,
  });

  let updated = 0;
  for (const wallet of candidates) {
    // Independent historical outcomes only — never boost from our calls / paper trades.
    const meta = (wallet.metadata ?? {}) as {
      independentWins?: number;
      independentSample?: number;
      independentAvgEntry?: number;
      lastIndependentOutcomeAt?: string;
    };
    const sample = meta.independentSample ?? wallet.sampleSize;
    if (sample < 1) {
      // Lightweight: promote to RELEVANT and wait for independent outcomes.
      if (wallet.stage === "OBSERVED") {
        await db.wallet.update({
          where: { id: wallet.id },
          data: { stage: promoteStage(wallet.stage, "RELEVANT") },
        });
      }
      continue;
    }

    const daysSince = meta.lastIndependentOutcomeAt
      ? (Date.now() - new Date(meta.lastIndependentOutcomeAt).getTime()) / 86_400_000
      : 14;
    const perf = sample > 0 ? (meta.independentWins ?? 0) / sample : 0;
    const q = computeWalletQuality({
      historicalPerformance: perf,
      sampleSize: sample,
      daysSinceLastOutcome: daysSince,
      entryQuality: meta.independentAvgEntry ?? 0.6,
    });

    let stage = promoteStage(wallet.stage, "ENRICHED");
    if (wallet.enrichmentPriority >= 3 && q.confidence >= 0.5 && q.qualityScore >= 55) {
      stage = promoteStage(stage, "INTELLIGENCE");
    }
    if (q.qualityScore >= 70 && q.confidence >= 0.7) {
      stage = promoteStage(stage, "SMART");
    }
    if (perf >= 0.6 && q.confidence >= 0.7 && sample >= 20) {
      stage = promoteStage(stage, "PROFITABLE");
    }

    await db.wallet.update({
      where: { id: wallet.id },
      data: {
        stage,
        qualityScore: q.qualityScore,
        confidence: q.confidence,
        sampleSize: q.sampleSize,
        lastUpdated: new Date(),
      },
    });
    updated += 1;
  }

  return { candidates: candidates.length, updated };
}
