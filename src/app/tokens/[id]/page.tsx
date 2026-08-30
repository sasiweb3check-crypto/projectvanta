import Link from "next/link";
import { notFound } from "next/navigation";
import { SetupBanner } from "@/components/setup-banner";
import { Stat } from "@/components/stat";
import { PaperOpenForm } from "@/components/paper-form";
import { isDatabaseConfigured } from "@/lib/db";
import { getTokenDetail } from "@/lib/pipeline/tokens";
import { shortAddress } from "@/lib/solana";
import { num, usd, when } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function TokenDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isDatabaseConfigured()) {
    return (
      <div>
        <SetupBanner />
        <p className="text-[#8b95a7]">Database not connected.</p>
      </div>
    );
  }
  const { id } = await params;
  const token = await getTokenDetail(id);
  if (!token) notFound();

  const score = token.scores[0];
  const snap = token.snapshots[0];

  return (
    <div>
      <SetupBanner />
      <Link href="/tokens" className="text-xs text-[#8b95a7]">
        ← Tokens
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{token.symbol ?? shortAddress(token.mint)}</h1>
      <p className="mono text-xs text-[#8b95a7]">{token.mint}</p>
      <p className="mb-4 mt-1 text-sm text-[#8b95a7]">
        {token.name ?? "—"} · {token.lifecycleStage}
      </p>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Final score" value={num(score?.finalScore, 0)} tone="good" />
        <Stat label="Source alpha" value={num(score?.sourceAlpha, 0)} />
        <Stat
          label="Indep. confluence"
          value={num(score?.independentConfluence, 0)}
          hint={`raw ${num(score?.rawConfluence, 0)}`}
          tone="intel"
        />
        <Stat label="Market / MC" value={usd(snap?.marketCap)} />
      </div>

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <Stat label="Survival" value={num(score?.survival, 0)} />
        <Stat label="Momentum" value={num(score?.momentum, 0)} />
        <Stat label="Entry quality" value={num(score?.entryQuality, 0)} />
      </div>

      <PaperOpenForm tokenId={token.id} />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium text-[#8b95a7]">AlphaEvents</h2>
          {token.alphaEvents.length === 0 ? (
            <p className="text-sm text-[#8b95a7]">None yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {token.alphaEvents.map((e) => (
                <li key={e.id} className="flex justify-between gap-3">
                  <span>
                    {e.eventType} · {e.isSource ? "source" : "intel"} ·{" "}
                    {shortAddress(e.wallet.address)}
                  </span>
                  <span className="text-xs text-[#8b95a7]">{when(e.timestamp)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel p-4">
          <h2 className="mb-3 text-sm font-medium text-[#8b95a7]">Top holders (snapshot)</h2>
          {token.holderSnapshots.length === 0 ? (
            <p className="text-sm text-[#8b95a7]">No top-holder snapshot yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {token.holderSnapshots.map((h) => (
                <li key={h.id} className="flex justify-between">
                  <span className="mono text-xs">
                    #{h.rank} {shortAddress(h.wallet.address)} · {h.wallet.stage}
                  </span>
                  <span className="text-xs text-[#8b95a7]">p{h.wallet.enrichmentPriority}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
