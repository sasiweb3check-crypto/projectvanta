/**
 * Feature Engine → Final Score.
 * Three signal families stay distinct:
 *   Source Alpha + Intelligence Confluence + Market / Token Quality
 * Then Survival, Momentum, Entry Quality → confidence-weighted composite.
 * Low-confidence intelligence must not dominate.
 */

import { SCORE_WEIGHTS } from "@/lib/config";
import { clamp, round } from "@/lib/solana";

export type ScoreComponent = {
  value: number;
  confidence: number;
};

export type FeatureInput = {
  sourceAlpha: ScoreComponent;
  independentConfluence: ScoreComponent;
  rawConfluence: number;
  survival: ScoreComponent;
  momentum: ScoreComponent;
  entryQuality: ScoreComponent;
};

export type FeatureOutput = {
  finalScore: number;
  sourceAlpha: number;
  intelligenceConfluence: number;
  rawConfluence: number;
  independentConfluence: number;
  marketQuality: number;
  survival: number;
  momentum: number;
  entryQuality: number;
  sourceAlphaConfidence: number;
  confluenceConfidence: number;
  marketConfidence: number;
  breakdown: {
    weightsUsed: Record<string, number>;
    components: Record<string, ScoreComponent>;
  };
};

function bounded(c: ScoreComponent): ScoreComponent {
  return {
    value: clamp(c.value, 0, 100),
    confidence: clamp(c.confidence, 0, 1),
  };
}

export function computeMarketQuality(survival: number, momentum: number): number {
  return round((clamp(survival, 0, 100) + clamp(momentum, 0, 100)) / 2);
}

/**
 * Confidence-weighted mix: each family's configured weight is scaled by its
 * confidence, then renormalized so a low-confidence family cannot dominate.
 */
export function computeFinalScore(input: FeatureInput): FeatureOutput {
  const sourceAlpha = bounded(input.sourceAlpha);
  const confluence = bounded(input.independentConfluence);
  const survival = bounded(input.survival);
  const momentum = bounded(input.momentum);
  const entryQuality = bounded(input.entryQuality);

  const rawWeights = {
    sourceAlpha: SCORE_WEIGHTS.sourceAlpha * Math.max(sourceAlpha.confidence, 0.05),
    independentConfluence:
      SCORE_WEIGHTS.independentConfluence * Math.max(confluence.confidence, 0.05),
    survival: SCORE_WEIGHTS.survival * Math.max(survival.confidence, 0.15),
    momentum: SCORE_WEIGHTS.momentum * Math.max(momentum.confidence, 0.15),
    entryQuality: SCORE_WEIGHTS.entryQuality * Math.max(entryQuality.confidence, 0.15),
  };
  const total = Object.values(rawWeights).reduce((a, b) => a + b, 0) || 1;
  const weightsUsed = {
    sourceAlpha: rawWeights.sourceAlpha / total,
    independentConfluence: rawWeights.independentConfluence / total,
    survival: rawWeights.survival / total,
    momentum: rawWeights.momentum / total,
    entryQuality: rawWeights.entryQuality / total,
  };

  const finalScore = round(
    sourceAlpha.value * weightsUsed.sourceAlpha +
      confluence.value * weightsUsed.independentConfluence +
      survival.value * weightsUsed.survival +
      momentum.value * weightsUsed.momentum +
      entryQuality.value * weightsUsed.entryQuality,
  );

  const marketQuality = computeMarketQuality(survival.value, momentum.value);
  const marketConfidence = (survival.confidence + momentum.confidence) / 2;

  return {
    finalScore,
    sourceAlpha: round(sourceAlpha.value),
    intelligenceConfluence: round(confluence.value),
    rawConfluence: round(clamp(input.rawConfluence, 0, 100)),
    independentConfluence: round(confluence.value),
    marketQuality,
    survival: round(survival.value),
    momentum: round(momentum.value),
    entryQuality: round(entryQuality.value),
    sourceAlphaConfidence: round(sourceAlpha.confidence, 3),
    confluenceConfidence: round(confluence.confidence, 3),
    marketConfidence: round(marketConfidence, 3),
    breakdown: {
      weightsUsed,
      components: { sourceAlpha, confluence, survival, momentum, entryQuality },
    },
  };
}

export function sourceAlphaFromEvents(params: {
  sourceBuyCount: number;
  sourceSellCount: number;
  latestSourceQuality: number | null;
  hoursSinceLastSource: number | null;
}): ScoreComponent {
  if (params.sourceBuyCount <= 0) return { value: 0, confidence: 0 };
  const recency =
    params.hoursSinceLastSource == null
      ? 0.6
      : clamp(1 - params.hoursSinceLastSource / 24, 0.15, 1);
  const net = clamp(params.sourceBuyCount - params.sourceSellCount * 0.6, 0, 6);
  const qualityBoost = (params.latestSourceQuality ?? 70) / 100;
  const value = clamp(35 + net * 12 * qualityBoost * recency, 0, 100);
  const confidence = clamp(0.55 + params.sourceBuyCount * 0.12, 0.55, 0.95);
  return { value, confidence };
}

export function entryQualityFromMarket(params: {
  marketCapUsd: number | null;
  tokenAgeHours: number | null;
  liquidityUsd: number | null;
  preferredMcMin: number;
  preferredMcMax: number;
}): ScoreComponent {
  let value = 40;
  let confidence = 0.35;
  if (params.marketCapUsd != null) {
    confidence += 0.25;
    if (
      params.marketCapUsd >= params.preferredMcMin &&
      params.marketCapUsd <= params.preferredMcMax
    ) {
      value += 25;
    } else if (params.marketCapUsd < params.preferredMcMin * 0.4) {
      value -= 10;
    } else if (params.marketCapUsd > params.preferredMcMax * 3) {
      value -= 20;
    }
  }
  if (params.tokenAgeHours != null) {
    confidence += 0.15;
    if (params.tokenAgeHours < 0.25) value -= 5;
    else if (params.tokenAgeHours < 6) value += 15;
    else if (params.tokenAgeHours < 36) value += 8;
    else value -= 8;
  }
  if (params.liquidityUsd != null && params.marketCapUsd && params.marketCapUsd > 0) {
    confidence += 0.2;
    const ratio = params.liquidityUsd / params.marketCapUsd;
    if (ratio >= 0.08) value += 15;
    else if (ratio >= 0.03) value += 6;
    else value -= 15;
  }
  return { value: clamp(value, 0, 100), confidence: clamp(confidence, 0, 1) };
}

export function survivalFromSafety(params: {
  safetyFlags: Record<string, unknown>;
  liquidityUsd: number | null;
  holdersCount: number | null;
}): ScoreComponent {
  const flags = params.safetyFlags;
  let value = 70;
  let confidence = 0.4;
  if (flags.honeypot === true || flags.mintAuthorityActive === true) {
    value -= 40;
    confidence = 0.8;
  }
  if (flags.lpLocked === true) {
    value += 10;
    confidence += 0.1;
  }
  if (params.liquidityUsd != null) {
    confidence += 0.2;
    if (params.liquidityUsd < 2000) value -= 25;
    else if (params.liquidityUsd > 20_000) value += 10;
  }
  if (params.holdersCount != null) {
    confidence += 0.15;
    if (params.holdersCount < 30) value -= 10;
    else if (params.holdersCount > 200) value += 8;
  }
  return { value: clamp(value, 0, 100), confidence: clamp(confidence, 0, 1) };
}

export function momentumFromVolumes(params: {
  volume5m: number | null;
  volume1h: number | null;
  volume24h: number | null;
  buyPressure: number | null;
}): ScoreComponent {
  let value = 40;
  let confidence = 0.25;
  const { volume5m, volume1h, volume24h, buyPressure } = params;
  if (volume1h != null && volume24h != null && volume24h > 0) {
    confidence += 0.3;
    const accel = volume1h / (volume24h / 24);
    if (accel > 3) value += 30;
    else if (accel > 1.5) value += 18;
    else if (accel < 0.4) value -= 15;
  }
  if (volume5m != null && volume1h != null && volume1h > 0) {
    confidence += 0.2;
    const burst = volume5m / (volume1h / 12);
    if (burst > 2) value += 15;
    else if (burst < 0.3) value -= 8;
  }
  if (buyPressure != null) {
    confidence += 0.15;
    value += clamp((buyPressure - 0.5) * 40, -20, 20);
  }
  return { value: clamp(value, 0, 100), confidence: clamp(confidence, 0, 1) };
}
