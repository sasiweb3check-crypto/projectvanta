/**
 * Independent confluence — not raw count.
 * Weighted sum of quality scores, then discounts for:
 *   same cluster / co-occurrence, same funding source, coordinated bundle, dust.
 * Require: entered within a time window, meaningful size, early vs token lifecycle.
 * Output both raw_confluence and independent_confluence. Score uses independent.
 */

import { CONFLUENCE } from "@/lib/config";
import { clamp } from "@/lib/solana";

export type ConfluenceWallet = {
  walletId: string;
  qualityScore: number;
  confidence: number;
  sampleSize: number;
  sizeUsd: number;
  timestamp: number;
  /** Same cluster / co-occurrence history key, if known. */
  clusterId?: string | null;
  /** Same funding source key, if known. */
  fundingId?: string | null;
  /** Bundle / signature cluster, if known. */
  bundleId?: string | null;
  tokenAgeHoursAtEntry: number | null;
};

export type ConfluenceResult = {
  rawConfluence: number;
  independentConfluence: number;
  walletCount: number;
  eligibleCount: number;
  confidence: number;
  discounts: Array<{ walletId: string; factor: number; reasons: string[] }>;
};

function eligible(w: ConfluenceWallet, now: number): boolean {
  const withinWindow = now - w.timestamp <= CONFLUENCE.windowMinutes * 60_000;
  const meaningful = w.sizeUsd >= CONFLUENCE.meaningfulSizeUsd;
  const early =
    w.tokenAgeHoursAtEntry == null ||
    w.tokenAgeHoursAtEntry <= CONFLUENCE.earlyMaxTokenAgeHours;
  return withinWindow && meaningful && early;
}

function groupDiscount(
  ids: Map<string, string[]>,
  key: string | null | undefined,
  walletId: string,
  discount: number,
  label: string,
  reasons: string[],
): number {
  if (!key) return 1;
  const members = ids.get(key) ?? [];
  if (members.length <= 1) return 1;
  // First wallet in the group keeps full weight; later ones are discounted.
  if (members[0] === walletId) return 1;
  reasons.push(label);
  return discount;
}

export function computeIndependentConfluence(
  wallets: ConfluenceWallet[],
  now = Date.now(),
): ConfluenceResult {
  const eligibleWallets = wallets.filter((w) => eligible(w, now));
  const raw = wallets.reduce(
    (sum, w) => sum + (w.qualityScore / 100) * clamp(w.confidence, 0, 1),
    0,
  );

  const clusters = new Map<string, string[]>();
  const fundings = new Map<string, string[]>();
  const bundles = new Map<string, string[]>();
  const sorted = [...eligibleWallets].sort((a, b) => a.timestamp - b.timestamp);

  for (const w of sorted) {
    if (w.clusterId) {
      const list = clusters.get(w.clusterId) ?? [];
      list.push(w.walletId);
      clusters.set(w.clusterId, list);
    }
    if (w.fundingId) {
      const list = fundings.get(w.fundingId) ?? [];
      list.push(w.walletId);
      fundings.set(w.fundingId, list);
    }
    if (w.bundleId) {
      const list = bundles.get(w.bundleId) ?? [];
      list.push(w.walletId);
      bundles.set(w.bundleId, list);
    }
  }

  // Tight timing that looks coordinated even without an explicit bundle id.
  const coordinatedIds = new Set<string>();
  for (let i = 1; i < sorted.length; i++) {
    const dt = Math.abs(sorted[i].timestamp - sorted[i - 1].timestamp);
    if (dt <= CONFLUENCE.coordinatedWindowSeconds * 1000) {
      coordinatedIds.add(sorted[i].walletId);
      coordinatedIds.add(sorted[i - 1].walletId);
    }
  }

  const discounts: ConfluenceResult["discounts"] = [];
  let independent = 0;
  let confWeighted = 0;
  let confMass = 0;

  for (const w of sorted) {
    const reasons: string[] = [];
    let factor = 1;
    factor *= groupDiscount(
      clusters,
      w.clusterId,
      w.walletId,
      CONFLUENCE.clusterDiscount,
      "same cluster / co-occurrence",
      reasons,
    );
    factor *= groupDiscount(
      fundings,
      w.fundingId,
      w.walletId,
      CONFLUENCE.fundingDiscount,
      "same funding source",
      reasons,
    );
    factor *= groupDiscount(
      bundles,
      w.bundleId,
      w.walletId,
      CONFLUENCE.coordinatedDiscount,
      "same transaction bundle",
      reasons,
    );
    if (coordinatedIds.has(w.walletId) && !w.bundleId) {
      // Only discount the later of a tight pair.
      const first = sorted.find((x) => coordinatedIds.has(x.walletId));
      if (first && first.walletId !== w.walletId) {
        factor *= CONFLUENCE.coordinatedDiscount;
        reasons.push("tight coordinated timing");
      }
    }
    if (w.sizeUsd < CONFLUENCE.meaningfulSizeUsd) {
      factor *= CONFLUENCE.dustDiscount;
      reasons.push("dust position");
    }

    const weight = (w.qualityScore / 100) * clamp(w.confidence, 0, 1) * factor;
    independent += weight;
    confWeighted += clamp(w.confidence, 0, 1) * w.sampleSize;
    confMass += w.sampleSize;
    discounts.push({ walletId: w.walletId, factor, reasons });
  }

  const confidence =
    eligibleWallets.length === 0
      ? 0
      : clamp(confMass > 0 ? confWeighted / Math.max(confMass, 1) : 0.2, 0, 1);

  return {
    rawConfluence: round2(raw * 20),
    independentConfluence: round2(independent * 20),
    walletCount: wallets.length,
    eligibleCount: eligibleWallets.length,
    confidence,
    discounts,
  };
}

function round2(n: number): number {
  return Math.round(clamp(n, 0, 100) * 100) / 100;
}
