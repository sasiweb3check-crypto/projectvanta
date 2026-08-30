"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Desk"],
  ["/sources", "Sources"],
  ["/intelligence", "Intelligence"],
  ["/tokens", "Tokens"],
  ["/calls", "Calls"],
  ["/paper", "Paper"],
  ["/performance", "Performance"],
] as const;

export function Nav() {
  const current = usePathname() || "/";
  return (
    <header className="sticky top-0 z-20 border-b border-[#232833] bg-[#0b0d10]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-lg font-semibold tracking-tight">VANTA</span>
          <span className="text-xs text-[#8b95a7]">token intelligence</span>
        </Link>
        <nav className="flex flex-wrap gap-1 text-sm">
          {LINKS.map(([href, label]) => {
            const active = href === "/" ? current === "/" : current.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`rounded-md px-2.5 py-1 ${
                  active ? "bg-[#1c2230] text-[#7ee0b0]" : "text-[#8b95a7] hover:text-[#e8edf5]"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
