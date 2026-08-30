/**
 * AlphaEvent → Feature Engine → append-only Score.
 * Uses independent_confluence, never raw count.
 */

import { PRIORITY_RULES } from "@/lib/config";
import { getPrisma } from "@/lib/db";
import { computeIndependentConfluence, type ConfluenceWallet } from "@/lib/pipeline/confluence";
import {
  computeFinalScore,
  entryQualityFromMarket,
  momentumFromVolumes,
  sourceAlphaFromEvents,
  survivalFromSafety,
} from "@/lib/pipeline/scoring";
import { recentEventsForToken } from "@/lib/pipeline/alpha-events";
import { latestSnapshot } from "@/lib/pipeline/tokens";

export async function scoreToken(tokenId: string) {
  const db = getPrisma();
  const token = await db.token.findUnique({ where: { id: tokenId } });
  if (!token) throw new Error("token not found");

  const [events, snap] = await Promise.all([
    recentEventsForToken(tokenId, 24),
    latestSnapshot(tokenId),
  ]);

  const sourceBuys = events.filter((e) => e.eventType === "SOURCE_BUY");
  const sourceSells = events.filter((e) => e.eventType === "SOURCE_SELL");
  const lastSource = sourceBuys[0] ?? sourceSells[0] ?? null;
  const hoursSinceLastSource = lastSource
    ? (Date.now() - lastSource.timestamp.getTime()) / 3600_000
    : null;

  const sourceAlpha = sourceAlphaFromEvents({
    sourceBuyCount: sourceBuys.length,
    sourceSellCount: sourceSells.length,
    latestSourceQuality: lastSource?.qualityAtTime ?? null,
    hoursSinceLastSource,
  });

  const intelBuys = events.filter((e) => e.eventType === "INTELLIGENCE_BUY");
  const tokenAgeHours = token.createdAt
    ? (Date.now() - token.createdAt.getTime()) / 3600_000
    : null;

  const confluenceWallets: ConfluenceWallet[] = intelBuys.map((e) => {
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

  const confluence = computeIndependentConfluence(confluenceWallets);

  const safetyFlags = (snap?.safetyFlags ?? {}) as Record<string, unknown>;
  const survival = survivalFromSafety({
    safetyFlags,
    liquidityUsd: snap?.liquidity ?? null,
    holdersCount: snap?.holdersCount ?? null,
  });
  const momentum = momentumFromVolumes({
    volume5m: snap?.volume5m ?? null,
    volume1h: snap?.volume1h ?? null,
    volume24h: snap?.volume24h ?? null,
    buyPressure: snap?.buyPressure ?? null,
  });
  const entryQuality = entryQualityFromMarket({
    marketCapUsd: snap?.marketCap ?? null,
    tokenAgeHours,
    liquidityUsd: snap?.liquidity ?? null,
    preferredMcMin: PRIORITY_RULES.preferredMcMin,
    preferredMcMax: PRIORITY_RULES.preferredMcMax,
  });

  const scored = computeFinalScore({
    sourceAlpha,
    independentConfluence: {
      value: confluence.independentConfluence,
      confidence: confluence.confidence,
    },
    rawConfluence: confluence.rawConfluence,
    survival,
    momentum,
    entryQuality,
  });

  const row = await db.score.create({
    data: {
      tokenId,
      finalScore: scored.finalScore,
      sourceAlpha: scored.sourceAlpha,
      intelligenceConfluence: scored.intelligenceConfluence,
      rawConfluence: scored.rawConfluence,
      independentConfluence: scored.independentConfluence,
      marketQuality: scored.marketQuality,
      survival: scored.survival,
      momentum: scored.momentum,
      entryQuality: scored.entryQuality,
      sourceAlphaConfidence: scored.sourceAlphaConfidence,
      confluenceConfidence: scored.confluenceConfidence,
      marketConfidence: scored.marketConfidence,
      breakdown: {
        ...scored.breakdown,
        confluenceDiscounts: confluence.discounts,
        eventCounts: {
          sourceBuys: sourceBuys.length,
          sourceSells: sourceSells.length,
          intelBuys: intelBuys.length,
        },
      },
    },
  });

  return row;
}
