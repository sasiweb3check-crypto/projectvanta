import { getAppStatus } from "@/lib/env";

export function SetupBanner() {
  const status = getAppStatus();
  if (status.missing.length === 0) return null;
  return (
    <div className="mb-4 rounded-xl border border-[#e7c27a]/40 bg-[#2a2210] px-4 py-3 text-sm text-[#e7c27a]">
      <strong className="mr-2">Access needed to go live:</strong>
      {status.missing.join(", ")}. Add these as environment variables (Aiven Service URI →{" "}
      <span className="mono">DATABASE_URL</span>, Helius key, Render cron secret). The app runs
      read-only until they are set.
    </div>
  );
}
