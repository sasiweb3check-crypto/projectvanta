import { SetupBanner } from "@/components/setup-banner";
import { Stat } from "@/components/stat";
import { closePaperAction } from "@/app/actions";
import { isDatabaseConfigured } from "@/lib/db";
import { paperOverview } from "@/lib/pipeline/paper-exec";
import { shortAddress } from "@/lib/solana";
import { num, usd, when } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function PaperPage() {
  if (!isDatabaseConfigured()) {
    return (
      <div>
        <SetupBanner />
        <p className="text-[#8b95a7]">Connect Aiven to use paper / degen mode.</p>
      </div>
    );
  }

  const { portfolio, trades } = await paperOverview();
  const open = trades.filter((t) => t.status === "OPEN");
  const realized = trades.reduce((s, t) => s + (t.realizedPnlUsd ?? 0), 0);

  return (
    <div>
      <SetupBanner />
      <h1 className="mb-1 text-2xl font-semibold">Paper / Degen</h1>
      <p className="mb-4 text-sm text-[#8b95a7]">
        Realistic fills: slippage from size vs liquidity, fees, point-in-time marks. No live
        trading.
      </p>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Cash" value={usd(portfolio.cashUsd)} />
        <Stat label="Starting" value={usd(portfolio.startingUsd)} />
        <Stat label="Open trades" value={String(open.length)} />
        <Stat
          label="Realized PnL"
          value={usd(realized)}
          tone={realized >= 0 ? "good" : "warn"}
        />
      </div>
      <div className="overflow-x-auto panel">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-[#8b95a7]">
            <tr>
              <th className="px-3 py-2">Token</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Size</th>
              <th className="px-3 py-2">Entry</th>
              <th className="px-3 py-2">Slip / fee</th>
              <th className="px-3 py-2">Max x</th>
              <th className="px-3 py-2">PnL</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {trades.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-[#8b95a7]" colSpan={8}>
                  No paper trades. Open one from a token or call.
                </td>
              </tr>
            ) : (
              trades.map((t) => (
                <tr key={t.id} className="border-t border-[#232833]">
                  <td className="px-3 py-2">
                    {t.token.symbol ?? shortAddress(t.token.mint)}
                    <div className="text-xs text-[#8b95a7]">{when(t.openedAt)}</div>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {t.status} · {t.mode}
                  </td>
                  <td className="px-3 py-2">{usd(t.sizeUsd)}</td>
                  <td className="px-3 py-2">{usd(t.entryPrice, 6)}</td>
                  <td className="px-3 py-2 text-xs">
                    {t.slippageBps} / {t.feeBps} bps
                  </td>
                  <td className="px-3 py-2">{num(t.maxMultiple, 2)}x</td>
                  <td className="px-3 py-2">{usd(t.realizedPnlUsd)}</td>
                  <td className="px-3 py-2">
                    {t.status === "OPEN" ? (
                      <form
                        action={async () => {
                          "use server";
                          await closePaperAction(t.id);
                        }}
                      >
                        <button className="text-xs text-[#8ab4ff]">Close</button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
