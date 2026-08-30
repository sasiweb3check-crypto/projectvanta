/**
 * Configurable north-star knobs.
 * Priority heuristics, scoring weights, confluence windows, paper costs.
 * Iterate here after the first pipeline works — do not invent extra systems.
 */

export type EnrichmentPriority = 0 | 1 | 2 | 3;

export const PRIORITY_RULES = {
  /** Bought early relative to token age / bonding curve. */
  earlyBuyMaxTokenAgeMinutes: 30,
  /** Appears across multiple tokens we already track. */
  multiTokenMinAppearances: 3,
  /** Profitable history on tokens we have outcome data for. */
  profitableHistoryMinSample: 5,
  profitableHistoryMinWinRate: 0.55,
  /** Preferred MC ranges. */
  preferredMcMin: Number(process.env.PREFERRED_MC_MIN ?? 20_000),
  preferredMcMax: Number(process.env.PREFERRED_MC_MAX ?? 2_000_000),
  /** Recently active. */
  recentActiveHours: 24,
  /** Position size is meaningful (not dust). */
  meaningfulSizeUsd: 50,
  dustUsd: 5,
} as const;

export const CONFLUENCE = {
  /** Entered within this window to count as the same confluence cluster. */
  windowMinutes: 45,
  /** Early relative to token lifecycle. */
  earlyMaxTokenAgeHours: 12,
  meaningfulSizeUsd: 50,
  dustUsd: 5,
  /** Tight timing that looks coordinated (same bundle / same slot cluster). */
  coordinatedWindowSeconds: 8,
  /** Discount factors applied to overlapping wallets (0–1 remaining weight). */
  clusterDiscount: 0.55,
  fundingDiscount: 0.5,
  coordinatedDiscount: 0.4,
  dustDiscount: 0.15,
} as const;

/** Final score families. Source Alpha has highest trust when present. */
export const SCORE_WEIGHTS = {
  sourceAlpha: 0.3,
  independentConfluence: 0.25,
  survival: 0.15,
  momentum: 0.15,
  entryQuality: 0.15,
} as const;

export const CALL_THRESHOLDS = {
  watchScore: 55,
  callScore: 72,
  minSourceAlphaOrConfluence: 20,
} as const;

export const PAPER = {
  defaultFeeBps: 30,
  degenFeeBps: 50,
  /** slippageBps ≈ (sizeUsd / liquidityUsd) * k, capped. */
  slippageK: 800,
  maxSlippageBps: 800,
  minLiquidityUsd: 1_000,
} as const;

export const QUALITY = {
  /** sample_confidence ≈ 1 - exp(-n / halfLife). 4 trades stay low; 147 saturates. */
  sampleHalfLife: 20,
  recencyHalfLifeDays: 21,
} as const;

export function numEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export const RATE_LIMITS = {
  heliusRps: numEnv("HELIUS_RPS", 4),
  dexscreenerRps: numEnv("DEXSCREENER_RPS", 2),
  jupiterRps: numEnv("JUPITER_RPS", 2),
  pumpfunRps: numEnv("PUMPFUN_RPS", 0.5),
} as const;

export const ACTIVE_TOKEN_STAGES = ["VALIDATING", "ACTIVE", "WATCH", "CALLED"] as const;
