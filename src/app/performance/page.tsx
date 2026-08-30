import Link from "next/link";
import { SetupBanner } from "@/components/setup-banner";
import { isDatabaseConfigured } from "@/lib/db";
import { callPerformance } from "@/lib/pipeline/performance";
import { shortAddress } from "@/lib/solana";
import { num, pct, usd, when } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function PerformancePage() {
  if (!isDatabaseConfigured()) {
    return (
      <div>
        <SetupBanner />
        <p className="text-[#8b95a7]">Connect Aiven to see attribution.</p>
      </div>
    );
  }

  const { calls, setups } = await callPerformance();

  return (
    <div>
      <SetupBanner />
      <h1 className="mb-1 text-2xl font-semibold">Call performance</h1>
      <p className="mb-4 text-sm text-[#8b95a7]">
        Attribution from stored source + intelligence wallet IDs. This is how the system later
        learns “source + 2 independent intelligence wallets is our best setup”.
      </p>

      <section className="panel mb-6 p-4">
        <h2 className="mb-3 text-sm font-medium text-[#8b95a7]">Setups</h2>
        {setups.length === 0 ? (
          <p className="text-sm text-[#8b95a7]">No calls yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-[#8b95a7]">
              <tr>
                <th className="py-2">Setup</th>
                <th className="py-2">n</th>
                <th className="py-2">Win rate</th>
                <th className="py-2">Avg score</th>
                <th className="py-2">Paper PnL</th>
              </tr>
            </thead>
            <tbody>
              {setups.map((s) => (
                <tr key={s.setup} className="border-t border-[#232833]">
                  <td className="py-2">{s.setup}</td>
                  <td className="py-2">{s.n}</td>
                  <td className="py-2">{pct(s.winRate)}</td>
                  <td className="py-2">{num(s.avgScore, 1)}</td>
                  <td className="py-2">{usd(s.sumPnl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="overflow-x-auto panel">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-[#8b95a7]">
            <tr>
              <th className="px-3 py-2">Token</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Score</th>
              <th className="px-3 py-2">Sources</th>
              <th className="px-3 py-2">Intel</th>
              <th className="px-3 py-2">Called</th>
            </tr>
          </thead>
          <tbody>
            {calls.map((c) => (
              <tr key={c.id} className="border-t border-[#232833]">
                <td className="px-3 py-2">
                  <Link href={`/tokens/${c.tokenId}`} className="hover:text-[#7ee0b0]">
                    {c.token.symbol ?? shortAddress(c.token.mint)}
                  </Link>
                </td>
                <td className="px-3 py-2 text-xs">{c.status}</td>
                <td className="px-3 py-2">{num(c.score, 0)}</td>
                <td className="px-3 py-2">{c.sourceWalletIds.length}</td>
                <td className="px-3 py-2">{c.intelligenceWalletIds.length}</td>
                <td className="px-3 py-2 text-xs text-[#8b95a7]">{when(c.calledAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
