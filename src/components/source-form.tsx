"use client";

import { useState, useTransition } from "react";
import { createSourceAction } from "@/app/actions";

export function SourceForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="panel grid gap-3 p-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const res = await createSourceAction(fd);
          setError(res.error ?? null);
          if (!res.error) e.currentTarget.reset();
        });
      }}
    >
      <label className="text-sm">
        <span className="mb-1 block text-[#8b95a7]">Address</span>
        <input
          name="address"
          required
          placeholder="Solana wallet"
          className="w-full rounded-md border border-[#232833] bg-[#0b0d10] px-3 py-2 mono text-sm"
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[#8b95a7]">Label</span>
        <input
          name="label"
          required
          placeholder="Alpha source"
          className="w-full rounded-md border border-[#232833] bg-[#0b0d10] px-3 py-2 text-sm"
        />
      </label>
      <label className="text-sm md:col-span-2">
        <span className="mb-1 block text-[#8b95a7]">Notes / tags</span>
        <div className="grid gap-2 md:grid-cols-2">
          <input
            name="notes"
            placeholder="Notes"
            className="w-full rounded-md border border-[#232833] bg-[#0b0d10] px-3 py-2 text-sm"
          />
          <input
            name="tags"
            placeholder="tags,comma,separated"
            className="w-full rounded-md border border-[#232833] bg-[#0b0d10] px-3 py-2 text-sm"
          />
        </div>
      </label>
      <div className="md:col-span-2 flex items-center gap-3">
        <button
          disabled={pending}
          className="rounded-md bg-[#7ee0b0] px-3 py-2 text-sm font-medium text-[#0b0d10] disabled:opacity-50"
        >
          {pending ? "Saving…" : "Add source"}
        </button>
        {error ? <span className="text-sm text-[#f07178]">{error}</span> : null}
      </div>
    </form>
  );
}
