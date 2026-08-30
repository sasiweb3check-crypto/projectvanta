import { SetupBanner } from "@/components/setup-banner";
import { isDatabaseConfigured } from "@/lib/db";
import { listIntelligenceWallets } from "@/lib/pipeline/wallets";
import { shortAddress } from "@/lib/solana";
import { num, when } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function IntelligencePage() {
  const wallets = isDatabaseConfigured() ? await listIntelligenceWallets() : [];

  return (
    <div>
      <SetupBanner />
      <h1 className="mb-1 text-2xl font-semibold">Intelligence Wallets</h1>
      <p className="mb-4 text-sm text-[#8b95a7]">
        Discovered wallets only. Holders stay OBSERVED until priority rules justify promotion.
        ENRICHED+ always carry quality, confidence, and sample size.
      </p>
      <div className="overflow-x-auto panel">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-[#8b95a7]">
            <tr>
              <th className="px-3 py-2">Address</th>
              <th className="px-3 py-2">Stage</th>
              <th className="px-3 py-2">Prio</th>
              <th className="px-3 py-2">Quality</th>
              <th className="px-3 py-2">Conf</th>
              <th className="px-3 py-2">n</th>
              <th className="px-3 py-2">Last seen</th>
            </tr>
          </thead>
          <tbody>
            {wallets.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-[#8b95a7]" colSpan={7}>
                  No discovered wallets yet. Top-holder fetch promotes only when justified.
                </td>
              </tr>
            ) : (
              wallets.map((w) => (
                <tr key={w.id} className="border-t border-[#232833]">
                  <td className="px-3 py-2 mono text-xs">{shortAddress(w.address, 6)}</td>
                  <td className="px-3 py-2 text-xs">{w.stage}</td>
                  <td className="px-3 py-2">{w.enrichmentPriority}</td>
                  <td className="px-3 py-2">{num(w.qualityScore, 0)}</td>
                  <td className="px-3 py-2">{num(w.confidence, 2)}</td>
                  <td className="px-3 py-2">{w.sampleSize}</td>
                  <td className="px-3 py-2 text-xs text-[#8b95a7]">{when(w.lastSeen)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
