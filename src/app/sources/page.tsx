import { SetupBanner } from "@/components/setup-banner";
import { SourceForm } from "@/components/source-form";
import { toggleSourceAction } from "@/app/actions";
import { isDatabaseConfigured } from "@/lib/db";
import { listSourceWallets } from "@/lib/pipeline/wallets";
import { shortAddress } from "@/lib/solana";
import { when } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const sources = isDatabaseConfigured() ? await listSourceWallets() : [];

  return (
    <div>
      <SetupBanner />
      <h1 className="mb-1 text-2xl font-semibold">My Sources</h1>
      <p className="mb-4 text-sm text-[#8b95a7]">
        Curated wallets. Canonical identity lives in <span className="mono">wallets</span>; this
        table is only a flag. Same address is never duplicated.
      </p>
      <SourceForm />
      <div className="mt-6 overflow-x-auto panel">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-[#8b95a7]">
            <tr>
              <th className="px-3 py-2">Label</th>
              <th className="px-3 py-2">Address</th>
              <th className="px-3 py-2">Stage</th>
              <th className="px-3 py-2">Added</th>
              <th className="px-3 py-2">Active</th>
            </tr>
          </thead>
          <tbody>
            {sources.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-[#8b95a7]" colSpan={5}>
                  No sources yet.
                </td>
              </tr>
            ) : (
              sources.map((s) => (
                <tr key={s.id} className="border-t border-[#232833]">
                  <td className="px-3 py-2">
                    <div className="font-medium">{s.label}</div>
                    <div className="text-xs text-[#8b95a7]">{s.tags.join(", ")}</div>
                  </td>
                  <td className="px-3 py-2 mono text-xs">{shortAddress(s.wallet.address, 6)}</td>
                  <td className="px-3 py-2 text-xs">{s.wallet.stage}</td>
                  <td className="px-3 py-2 text-xs text-[#8b95a7]">{when(s.addedAt)}</td>
                  <td className="px-3 py-2">
                    <form
                      action={async () => {
                        "use server";
                        await toggleSourceAction(s.id, !s.isActive);
                      }}
                    >
                      <button className="text-xs text-[#8ab4ff]">
                        {s.isActive ? "On" : "Off"}
                      </button>
                    </form>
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
