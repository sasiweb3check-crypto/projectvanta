/**
 * AlphaEvent is the bridge between wallet activity and the Feature Engine / Call generation.
 * Idempotent via externalId (signature + mint + wallet + type).
 */

import type { AlphaEventType, Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";

export async function recordAlphaEvent(input: {
  tokenId: string;
  walletId: string;
  eventType: AlphaEventType;
  timestamp: Date;
  isSource: boolean;
  qualityAtTime?: number | null;
  size?: number | null;
  valueUsd?: number | null;
  metadata?: Record<string, unknown>;
  externalId?: string;
}) {
  const db = getPrisma();
  if (input.externalId) {
    const existing = await db.alphaEvent.findUnique({ where: { externalId: input.externalId } });
    if (existing) return { event: existing, created: false };
  }
  try {
    const event = await db.alphaEvent.create({
      data: {
        tokenId: input.tokenId,
        walletId: input.walletId,
        eventType: input.eventType,
        timestamp: input.timestamp,
        isSource: input.isSource,
        qualityAtTime: input.qualityAtTime ?? null,
        size: input.size ?? null,
        valueUsd: input.valueUsd ?? null,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
        externalId: input.externalId,
      },
    });
    return { event, created: true };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "P2002") {
      const existing = await db.alphaEvent.findFirstOrThrow({
        where: {
          tokenId: input.tokenId,
          walletId: input.walletId,
          eventType: input.eventType,
          timestamp: input.timestamp,
        },
      });
      return { event: existing, created: false };
    }
    throw err;
  }
}

export async function recentEventsForToken(tokenId: string, hours = 24) {
  const since = new Date(Date.now() - hours * 3600_000);
  return getPrisma().alphaEvent.findMany({
    where: { tokenId, timestamp: { gte: since } },
    include: { wallet: { include: { source: true } } },
    orderBy: { timestamp: "desc" },
  });
}
