/**
 * Paper / Degen mode — realistic marks. No automatic real trading.
 */

import type { PaperMode } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { estimateFill, markPosition, realizedPnl, type Mark } from "@/lib/pipeline/paper";
import { latestSnapshot } from "@/lib/pipeline/tokens";

export async function ensureDefaultPortfolio() {
  const db = getPrisma();
  return db.paperPortfolio.upsert({
    where: { name: "default" },
    create: { name: "default", mode: "PAPER" },
    update: {},
  });
}

export async function openPaperTrade(input: {
  tokenId: string;
  sizeUsd: number;
  mode?: PaperMode;
  callId?: string;
}) {
  const db = getPrisma();
  const portfolio = await ensureDefaultPortfolio();
  if (portfolio.cashUsd < input.sizeUsd) {
    throw new Error("Insufficient paper cash");
  }
  const snap = await latestSnapshot(input.tokenId);
  if (!snap?.price) throw new Error("No point-in-time price snapshot");

  const mode = input.mode ?? portfolio.mode;
  const fill = estimateFill({
    markPrice: snap.price,
    sizeUsd: input.sizeUsd,
    liquidityUsd: snap.liquidity,
    mode,
    side: "buy",
  });
  const firstMark = markPosition({
    tokensReceived: fill.tokensReceived,
    entryPrice: fill.fillPrice,
    markPrice: snap.price,
    sizeUsd: input.sizeUsd,
  });

  const [trade] = await db.$transaction([
    db.paperTrade.create({
      data: {
        portfolioId: portfolio.id,
        tokenId: input.tokenId,
        callId: input.callId,
        mode,
        entryPrice: fill.fillPrice,
        sizeUsd: input.sizeUsd,
        tokensReceived: fill.tokensReceived,
        slippageBps: fill.slippageBps,
        feeBps: fill.feeBps,
        marks: [firstMark],
        maxMultiple: firstMark.multiple,
        metadata: { markPriceAtOpen: snap.price, snapshotId: snap.id },
      },
    }),
    db.paperPortfolio.update({
      where: { id: portfolio.id },
      data: { cashUsd: { decrement: input.sizeUsd } },
    }),
  ]);
  return trade;
}

export async function markOpenTrades() {
  const db = getPrisma();
  const opens = await db.paperTrade.findMany({
    where: { status: "OPEN" },
    include: { token: true },
  });
  let marked = 0;
  for (const trade of opens) {
    const snap = await latestSnapshot(trade.tokenId);
    if (!snap?.price) continue;
    const next = markPosition({
      tokensReceived: trade.tokensReceived,
      entryPrice: trade.entryPrice,
      markPrice: snap.price,
      sizeUsd: trade.sizeUsd,
    });
    const marks = [...((trade.marks as Mark[]) ?? []), next];
    const maxMultiple = Math.max(trade.maxMultiple ?? 0, next.multiple);
    await db.paperTrade.update({
      where: { id: trade.id },
      data: {
        marks: marks as unknown as Prisma.InputJsonValue,
        maxMultiple,
      },
    });
    marked += 1;
  }
  return { marked };
}

export async function closePaperTrade(tradeId: string) {
  const db = getPrisma();
  const trade = await db.paperTrade.findUnique({ where: { id: tradeId } });
  if (!trade || trade.status !== "OPEN") throw new Error("Trade is not open");
  const snap = await latestSnapshot(trade.tokenId);
  if (!snap?.price) throw new Error("No point-in-time price snapshot");

  const fill = estimateFill({
    markPrice: snap.price,
    sizeUsd: trade.tokensReceived * snap.price,
    liquidityUsd: snap.liquidity,
    mode: trade.mode,
    side: "sell",
  });
  const pnl = realizedPnl({
    sizeUsd: trade.sizeUsd,
    tokensReceived: trade.tokensReceived,
    exitFillPrice: fill.fillPrice,
  });
  const lastMark = markPosition({
    tokensReceived: trade.tokensReceived,
    entryPrice: trade.entryPrice,
    markPrice: fill.fillPrice,
    sizeUsd: trade.sizeUsd,
  });
  const marks = [...((trade.marks as Mark[]) ?? []), lastMark];

  const [closed] = await db.$transaction([
    db.paperTrade.update({
      where: { id: trade.id },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
        exitPrice: fill.fillPrice,
        realizedPnlUsd: pnl,
        marks: marks as unknown as Prisma.InputJsonValue,
        maxMultiple: Math.max(trade.maxMultiple ?? 0, lastMark.multiple),
      },
    }),
    db.paperPortfolio.update({
      where: { id: trade.portfolioId },
      data: { cashUsd: { increment: trade.tokensReceived * fill.fillPrice } },
    }),
  ]);
  return closed;
}

export async function paperOverview() {
  const db = getPrisma();
  const portfolio = await ensureDefaultPortfolio();
  const trades = await db.paperTrade.findMany({
    where: { portfolioId: portfolio.id },
    orderBy: { openedAt: "desc" },
    include: { token: true, call: true },
    take: 50,
  });
  return { portfolio, trades };
}
