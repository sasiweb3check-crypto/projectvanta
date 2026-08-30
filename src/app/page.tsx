import Link from "next/link";
import { SetupBanner } from "@/components/setup-banner";
import { Stat } from "@/components/stat";
import { isDatabaseConfigured } from "@/lib/db";
import { getPrisma } from "@/lib/db";
import { num, usd, when } from "@/lib/fmt";
import { shortAddress } from "@/lib/solana";

export const dynamic = "force-dynamic";

export default async function DeskPage() {
  if (!isDatabaseConfigured()) {
    return (
      <div>
        <SetupBanner />
        <h1 className="mb-2 text-2xl font-semibold">Desk</h1>
        <p className="text-[#8b95a7]">
          Connect Aiven Postgres (<span className="mono">DATABASE_URL</span>) to load the token
          desk. Schema and jobs are already in the repo.
        </p>
      </div>
    );
  }

  const db = getPrisma();
  const [sources, tokens, calls, scores, notes] = await Promise.all([
    db.sourceWallet.count({ where: { isActive: true } }),
    db.token.count({ where: { lifecycleStage: { in: ["ACTIVE", "WATCH", "CALLED"] } } }),
    db.call.count({ where: { status: { in: ["WATCH", "OPEN"] } } }),
    db.score.findMany({
      orderBy: { timestamp: "desc" },
      take: 8,
      include: { token: true },
    }),
    db.notification.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { token: true },
    }),
  ]);

  return (
    <div>
      <SetupBanner />
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Desk</h1>
        <p className="text-sm text-[#8b95a7]">
          Token-centric pipeline. Source Alpha + Independent Confluence + Market Quality.
        </p>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Active sources" value={String(sources)} />
        <Stat label="Live tokens" value={String(tokens)} tone="intel" />
        <Stat label="Open / watch calls" value={String(calls)} tone="good" />
        <Stat label="Latest scores" value={String(scores.length)} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium text-[#8b95a7]">Latest scores</h2>
          <div className="space-y-2">
            {scores.length === 0 ? (
              <Empty>No scores yet. Add a source wallet and run the poller.</Empty>
            ) : (
              scores.map((s) => (
                <Link
                  key={s.id}
                  href={`/tokens/${s.tokenId}`}
                  className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-[#1c2230]"
                >
                  <div>
                    <div className="font-medium">{s.token.symbol ?? shortAddress(s.token.mint)}</div>
                    <div className="text-xs text-[#8b95a7]">{when(s.timestamp)}</div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-semibold text-[#7ee0b0]">{num(s.finalScore, 0)}</div>
                    <div className="text-xs text-[#8b95a7]">
                      src {num(s.sourceAlpha, 0)} · intel {num(s.independentConfluence, 0)}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium text-[#8b95a7]">Alerts</h2>
          <div className="space-y-2">
            {notes.length === 0 ? (
              <Empty>No notifications.</Empty>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="rounded-lg px-2 py-2">
                  <div className="text-sm font-medium">{n.type.replaceAll("_", " ")}</div>
                  <div className="text-xs text-[#8b95a7]">
                    {n.token?.symbol ?? n.tokenId ?? "—"} · {when(n.createdAt)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
      <p className="mt-6 text-xs text-[#8b95a7]">
        Paper marks use last snapshot price {usd(null)}. Automatic real trading is out of scope.
      </p>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-[#8b95a7]">{children}</p>;
}
