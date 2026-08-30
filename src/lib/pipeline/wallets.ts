/**
 * Canonical wallet identity. ONE table: Wallet.address is unique.
 * SourceWallet is a thin relation/flag — never a second identity for the same address.
 */

import type { Prisma, WalletStage } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { isSolanaAddress } from "@/lib/solana";
import { assignPriority, isEarlyBuy, type PrioritySignals } from "@/lib/pipeline/prioritize";

export async function upsertWallet(address: string, seenAt = new Date()) {
  const addr = address.trim();
  if (!isSolanaAddress(addr)) throw new Error("Invalid Solana address");
  const db = getPrisma();
  return db.wallet.upsert({
    where: { address: addr },
    create: { address: addr, firstSeen: seenAt, lastSeen: seenAt, stage: "UNKNOWN" },
    update: { lastSeen: seenAt },
  });
}

export async function addSourceWallet(input: {
  address: string;
  label: string;
  notes?: string;
  tags?: string[];
}) {
  const wallet = await upsertWallet(input.address);
  const db = getPrisma();
  const existing = await db.sourceWallet.findUnique({ where: { walletId: wallet.id } });
  if (existing) {
    return db.sourceWallet.update({
      where: { id: existing.id },
      data: {
        label: input.label,
        notes: input.notes,
        tags: input.tags ?? existing.tags,
        isActive: true,
      },
      include: { wallet: true },
    });
  }
  return db.sourceWallet.create({
    data: {
      walletId: wallet.id,
      label: input.label,
      notes: input.notes,
      tags: input.tags ?? [],
    },
    include: { wallet: true },
  });
}

export async function listSourceWallets() {
  return getPrisma().sourceWallet.findMany({
    orderBy: { addedAt: "desc" },
    include: { wallet: true },
  });
}

export async function setSourceActive(id: string, isActive: boolean) {
  return getPrisma().sourceWallet.update({ where: { id }, data: { isActive } });
}

export async function updateSourceWallet(
  id: string,
  data: { label?: string; notes?: string | null; tags?: string[]; isActive?: boolean },
) {
  return getPrisma().sourceWallet.update({ where: { id }, data });
}

const STAGE_RANK: Record<WalletStage, number> = {
  UNKNOWN: 0,
  OBSERVED: 1,
  RELEVANT: 2,
  ENRICHED: 3,
  INTELLIGENCE: 4,
  SMART: 5,
  PROFITABLE: 6,
};

export function promoteStage(current: WalletStage, next: WalletStage): WalletStage {
  return STAGE_RANK[next] > STAGE_RANK[current] ? next : current;
}

export async function observeWallet(params: {
  address: string;
  tokenId: string;
  tokenAgeMinutes: number | null;
  marketCapUsd: number | null;
  sizeUsd: number | null;
  seenAt?: Date;
}) {
  const wallet = await upsertWallet(params.address, params.seenAt);
  const db = getPrisma();

  const appearances = await db.holderSnapshot.groupBy({
    by: ["tokenId"],
    where: { walletId: wallet.id },
  });

  const independentOutcomes = (wallet.metadata ?? {}) as {
    independentWins?: number;
    independentSample?: number;
  };
  const sample = independentOutcomes.independentSample ?? wallet.sampleSize;
  const wins = independentOutcomes.independentWins ?? 0;

  const signals: PrioritySignals = {
    boughtEarly: isEarlyBuy(params.tokenAgeMinutes),
    trackedTokenAppearances: Math.max(appearances.length, 1),
    profitableHistory: sample > 0 && wins / sample >= 0.55,
    profitableSampleSize: sample,
    marketCapUsd: params.marketCapUsd,
    minutesSinceActive: 0,
    sizeUsd: params.sizeUsd,
  };
  const { priority, reasons } = assignPriority(signals);

  let nextStage = promoteStage(wallet.stage, "OBSERVED");
  if (priority >= 2) nextStage = promoteStage(nextStage, "RELEVANT");

  const metadata = {
    ...((wallet.metadata as Record<string, unknown>) ?? {}),
    lastPriorityReasons: reasons,
  } satisfies Prisma.InputJsonValue;

  return db.wallet.update({
    where: { id: wallet.id },
    data: {
      enrichmentPriority: Math.max(wallet.enrichmentPriority, priority),
      stage: nextStage,
      lastSeen: params.seenAt ?? new Date(),
      metadata,
    },
  });
}

export async function listIntelligenceWallets() {
  return getPrisma().wallet.findMany({
    where: {
      source: null,
      stage: { not: "UNKNOWN" },
    },
    orderBy: [{ enrichmentPriority: "desc" }, { qualityScore: "desc" }, { lastSeen: "desc" }],
    take: 200,
    include: { source: true },
  });
}
