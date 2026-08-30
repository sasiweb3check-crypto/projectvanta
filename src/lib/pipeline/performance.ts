/**
 * Call performance / attribution views.
 * Learns what actually worked: source + independent intelligence combinations.
 * Reads stored attribution — does not invent extra analytics tables.
 */

import { getPrisma } from "@/lib/db";

export async function callPerformance() {
  const db = getPrisma();
  const calls = await db.call.findMany({
    orderBy: { calledAt: "desc" },
    take: 200,
    include: { token: true, paperTrades: true },
  });

  const buckets = new Map<
    string,
    { setup: string; n: number; wins: number; sumPnl: number; sumScore: number }
  >();

  for (const call of calls) {
    const setup = `${call.sourceWalletIds.length} source + ${call.intelligenceWalletIds.length} intel`;
    const pnl = call.paperTrades.reduce((s, t) => s + (t.realizedPnlUsd ?? 0), 0);
    const closed = call.paperTrades.filter((t) => t.status === "CLOSED");
    const win = closed.some((t) => (t.realizedPnlUsd ?? 0) > 0);
    const cur = buckets.get(setup) ?? {
      setup,
      n: 0,
      wins: 0,
      sumPnl: 0,
      sumScore: 0,
    };
    cur.n += 1;
    if (closed.length) {
      if (win) cur.wins += 1;
      cur.sumPnl += pnl;
    }
    cur.sumScore += call.score;
    buckets.set(setup, cur);
  }

  const setups = [...buckets.values()]
    .map((b) => ({
      ...b,
      avgScore: b.n ? b.sumScore / b.n : 0,
      winRate: b.n ? b.wins / b.n : 0,
    }))
    .sort((a, b) => b.n - a.n);

  return { calls, setups };
}

export async function unreadNotifications(limit = 20) {
  return getPrisma().notification.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { token: true },
  });
}
