/**
 * Retrospective labeling rules (no naive feedback loops):
 * Never immediately boost a wallet because a call or paper trade succeeded.
 * Update quality from independent historical outcomes only.
 * quality ≈ historical_performance × sample_confidence × recency × entry_quality
 */

import { QUALITY } from "@/lib/config";
import { clamp, round } from "@/lib/solana";

export type QualityInput = {
  /** 0–1 historical performance from independent outcomes (not our calls). */
  historicalPerformance: number;
  sampleSize: number;
  /** Days since the most recent independent outcome used. */
  daysSinceLastOutcome: number;
  /** 0–1 average entry quality of those outcomes. */
  entryQuality: number;
};

export type QualityOutput = {
  qualityScore: number;
  confidence: number;
  sampleSize: number;
};

export function sampleConfidence(sampleSize: number): number {
  // 4 trades ≈ 0.18; 20 ≈ 0.63; 147 ≈ 0.999 — lucky streaks cannot outrank depth.
  return clamp(1 - Math.exp(-Math.max(0, sampleSize) / QUALITY.sampleHalfLife), 0, 1);
}

export function recencyFactor(daysSinceLastOutcome: number): number {
  return clamp(
    Math.exp(-Math.max(0, daysSinceLastOutcome) / QUALITY.recencyHalfLifeDays),
    0.08,
    1,
  );
}

export function computeWalletQuality(input: QualityInput): QualityOutput {
  const conf = sampleConfidence(input.sampleSize);
  const recency = recencyFactor(input.daysSinceLastOutcome);
  const perf = clamp(input.historicalPerformance, 0, 1);
  const entry = clamp(input.entryQuality, 0, 1);
  const qualityScore = round(perf * conf * recency * entry * 100);
  return {
    qualityScore,
    confidence: round(conf, 3),
    sampleSize: input.sampleSize,
  };
}
