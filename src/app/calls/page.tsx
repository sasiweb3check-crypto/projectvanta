import Link from "next/link";
import { SetupBanner } from "@/components/setup-banner";
import { PaperOpenForm } from "@/components/paper-form";
import { isDatabaseConfigured } from "@/lib/db";
import { listCalls } from "@/lib/pipeline/calls";
import { shortAddress } from "@/lib/solana";
import { num, usd, when } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function CallsPage() {
  const calls = isDatabaseConfigured() ? await listCalls() : [];

  return (
    <div>
      <SetupBanner />
      <h1 className="mb-1 text-2xl font-semibold">Calls</h1>
      <p className="mb-4 text-sm text-[#8b95a7]">
        Every call stores source wallets, intelligence wallets, triggering AlphaEvents, and the
        score breakdown at call time.
      </p>
      <div className="space-y-4">
        {calls.length === 0 ? (
          <div className="panel p-6 text-sm text-[#8b95a7]">No calls yet.</div>
        ) : (
          calls.map((c) => (
            <article key={c.id} className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/tokens/${c.tokenId}`} className="text-lg font-semibold hover:text-[#7ee0b0]">
                    {c.token.symbol ?? shortAddress(c.token.mint)}
                  </Link>
                  <div className="text-xs text-[#8b95a7]">
                    {c.status} · {when(c.calledAt)} · score {num(c.score, 0)}
                  </div>
                </div>
                <div className="text-right text-sm">
                  <div>entry {usd(c.entryPrice, 6)}</div>
                  <div className="text-[#8b95a7]">MC {usd(c.entryMc)}</div>
                </div>
              </div>
              <div className="mt-3 grid gap-2 text-xs text-[#8b95a7] md:grid-cols-3">
                <div>sources {c.sourceWalletIds.length}</div>
                <div>intel {c.intelligenceWalletIds.length}</div>
                <div>events {c.alphaEventIds.length}</div>
              </div>
              {c.status === "OPEN" || c.status === "WATCH" ? (
                <div className="mt-3">
                  <PaperOpenForm tokenId={c.tokenId} callId={c.id} />
                </div>
              ) : null}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
