export function Stat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "good" | "warn" | "intel";
}) {
  const color =
    tone === "good"
      ? "text-[#7ee0b0]"
      : tone === "warn"
        ? "text-[#e7c27a]"
        : tone === "intel"
          ? "text-[#8ab4ff]"
          : "text-[#e8edf5]";
  return (
    <div className="panel px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-[#8b95a7]">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${color}`}>{value}</div>
      {hint ? <div className="mt-1 text-xs text-[#8b95a7]">{hint}</div> : null}
    </div>
  );
}
