"use client";

import { useState, useTransition } from "react";
import { openPaperAction } from "@/app/actions";

export function PaperOpenForm({
  tokenId,
  callId,
}: {
  tokenId: string;
  callId?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="panel flex flex-wrap items-end gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const res = await openPaperAction(fd);
          setError(res.error ?? null);
        });
      }}
    >
      <input type="hidden" name="tokenId" value={tokenId} />
      {callId ? <input type="hidden" name="callId" value={callId} /> : null}
      <label className="text-sm">
        <span className="mb-1 block text-[#8b95a7]">Size USD</span>
        <input
          name="sizeUsd"
          type="number"
          min={10}
          step={10}
          defaultValue={100}
          className="w-32 rounded-md border border-[#232833] bg-[#0b0d10] px-3 py-2 text-sm"
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[#8b95a7]">Mode</span>
        <select
          name="mode"
          className="rounded-md border border-[#232833] bg-[#0b0d10] px-3 py-2 text-sm"
        >
          <option value="PAPER">Paper</option>
          <option value="DEGEN">Degen</option>
        </select>
      </label>
      <button
        disabled={pending}
        className="rounded-md bg-[#7ee0b0] px-3 py-2 text-sm font-medium text-[#0b0d10] disabled:opacity-50"
      >
        {pending ? "Opening…" : "Open paper trade"}
      </button>
      {error ? <span className="text-sm text-[#f07178]">{error}</span> : null}
    </form>
  );
}
