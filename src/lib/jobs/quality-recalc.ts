/**
 * Nightly / periodic quality recalculation with decay.
 * No feedback loops: independent historical outcomes only.
 */

import { getPrisma } from "@/lib/db";
import { computeWalletQuality } from "@/lib/pipeline/quality";

export async function runQualityRecalc() {
  const db = getPrisma();
  const wallets = await db.wallet.findMany({
    where: { stage: { in: ["ENRICHED", "INTELLIGENCE", "SMART", "PROFITABLE"] } },
    take: 200,
  });

  let updated = 0;
  for (const wallet of wallets) {
    const meta = (wallet.metadata ?? {}) as {
      independentWins?: number;
      independentSample?: number;
      independentAvgEntry?: number;
      lastIndependentOutcomeAt?: string;
    };
    const sample = meta.independentSample ?? wallet.sampleSize;
    if (sample < 1) continue;
    const daysSince = meta.lastIndependentOutcomeAt
      ? (Date.now() - new Date(meta.lastIndependentOutcomeAt).getTime()) / 86_400_000
      : 30;
    const perf = (meta.independentWins ?? 0) / sample;
    const q = computeWalletQuality({
      historicalPerformance: perf,
      sampleSize: sample,
      daysSinceLastOutcome: daysSince,
      entryQuality: meta.independentAvgEntry ?? 0.6,
    });
    await db.wallet.update({
      where: { id: wallet.id },
      data: {
        qualityScore: q.qualityScore,
        confidence: q.confidence,
        sampleSize: q.sampleSize,
      },
    });
    updated += 1;
  }

  return { wallets: wallets.length, updated };
}
