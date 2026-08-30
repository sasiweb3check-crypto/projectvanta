import Link from "next/link";
import { SetupBanner } from "@/components/setup-banner";
import { isDatabaseConfigured } from "@/lib/db";
import { listTokens } from "@/lib/pipeline/tokens";
import { shortAddress } from "@/lib/solana";
import { num, usd, when } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function TokensPage() {
  const tokens = isDatabaseConfigured() ? await listTokens() : [];

  return (
    <div>
      <SetupBanner />
      <h1 className="mb-1 text-2xl font-semibold">Tokens</h1>
      <p className="mb-4 text-sm text-[#8b95a7]">
        Token is the center of the universe. Created from source activity, not holder dumps.
      </p>
      <div className="overflow-x-auto panel">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-[#8b95a7]">
            <tr>
              <th className="px-3 py-2">Token</th>
              <th className="px-3 py-2">Stage</th>
              <th className="px-3 py-2">MC</th>
              <th className="px-3 py-2">Score</th>
              <th className="px-3 py-2">First seen</th>
            </tr>
          </thead>
          <tbody>
            {tokens.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-[#8b95a7]" colSpan={5}>
                  No tokens discovered yet.
                </td>
              </tr>
            ) : (
              tokens.map((t) => {
                const score = t.scores[0];
                const snap = t.snapshots[0];
                return (
                  <tr key={t.id} className="border-t border-[#232833]">
                    <td className="px-3 py-2">
                      <Link href={`/tokens/${t.id}`} className="font-medium hover:text-[#7ee0b0]">
                        {t.symbol ?? shortAddress(t.mint)}
                      </Link>
                      <div className="mono text-xs text-[#8b95a7]">{shortAddress(t.mint, 6)}</div>
                    </td>
                    <td className="px-3 py-2 text-xs">{t.lifecycleStage}</td>
                    <td className="px-3 py-2">{usd(snap?.marketCap)}</td>
                    <td className="px-3 py-2 text-[#7ee0b0]">{num(score?.finalScore, 0)}</td>
                    <td className="px-3 py-2 text-xs text-[#8b95a7]">{when(t.firstSeenAt)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
