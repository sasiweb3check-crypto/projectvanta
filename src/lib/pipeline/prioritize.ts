/**
 * Enrichment priority system (must implement).
 * When a wallet is first observed, assign priority:
 *   0 ignore / store minimal record only
 *   1 lightweight tracking
 *   2 PnL / basic performance enrichment
 *   3 deep intelligence
 *
 * Seeing a holder is NOT enough to become an intelligence wallet.
 */

import { PRIORITY_RULES, type EnrichmentPriority } from "@/lib/config";

export type PrioritySignals = {
  /** Bought early relative to token age / bonding curve. */
  boughtEarly: boolean;
  /** Distinct tokens we already track where this wallet appeared. */
  trackedTokenAppearances: number;
  /** Has profitable history on tokens we have outcome data for. */
  profitableHistory: boolean;
  profitableSampleSize: number;
  /** Token MC at observation time (USD). */
  marketCapUsd: number | null;
  /** Minutes since last on-chain activity we observed. */
  minutesSinceActive: number | null;
  /** Position size in USD. */
  sizeUsd: number | null;
};

export type PriorityResult = {
  priority: EnrichmentPriority;
  reasons: string[];
};

function inPreferredMc(mc: number | null): boolean {
  if (mc == null || !Number.isFinite(mc)) return false;
  return mc >= PRIORITY_RULES.preferredMcMin && mc <= PRIORITY_RULES.preferredMcMax;
}

export function assignPriority(s: PrioritySignals): PriorityResult {
  const reasons: string[] = [];
  const size = s.sizeUsd ?? 0;
  const isDust = size > 0 && size < PRIORITY_RULES.dustUsd;
  const meaningful = size >= PRIORITY_RULES.meaningfulSizeUsd;
  const recent =
    s.minutesSinceActive != null &&
    s.minutesSinceActive <= PRIORITY_RULES.recentActiveHours * 60;
  const multi = s.trackedTokenAppearances >= PRIORITY_RULES.multiTokenMinAppearances;
  const preferredMc = inPreferredMc(s.marketCapUsd);
  const profitable =
    s.profitableHistory &&
    s.profitableSampleSize >= PRIORITY_RULES.profitableHistoryMinSample;

  if (isDust && !s.boughtEarly && !multi && !profitable) {
    reasons.push("dust position, no other signals — store minimal record");
    return { priority: 0, reasons };
  }

  if (s.boughtEarly) reasons.push("bought early vs token age");
  if (multi) reasons.push(`appears on ${s.trackedTokenAppearances} tracked tokens`);
  if (profitable) reasons.push(`profitable history n=${s.profitableSampleSize}`);
  if (preferredMc) reasons.push("operates in preferred MC band");
  if (recent) reasons.push("recently active");
  if (meaningful) reasons.push("meaningful position size");

  // Priority 3: deep intelligence — multiple high-value signals, cost is justified.
  if (profitable && (s.boughtEarly || multi) && (meaningful || preferredMc)) {
    return { priority: 3, reasons };
  }

  // Priority 2: PnL / basic performance — early, multi-token, or preferred-band + size.
  if (s.boughtEarly || multi || profitable || (preferredMc && meaningful)) {
    return { priority: 2, reasons };
  }

  // Priority 1: lightweight tracking — recently active or non-dust size.
  if (recent || meaningful || size > 0) {
    if (reasons.length === 0) reasons.push("lightweight observation");
    return { priority: 1, reasons };
  }

  reasons.push("no actionable signals");
  return { priority: 0, reasons };
}

export function isEarlyBuy(tokenAgeMinutes: number | null): boolean {
  if (tokenAgeMinutes == null) return false;
  return tokenAgeMinutes >= 0 && tokenAgeMinutes <= PRIORITY_RULES.earlyBuyMaxTokenAgeMinutes;
}
