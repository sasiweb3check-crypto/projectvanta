const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;

/** Lightweight Solana address check — no @solana/web3.js dependency. */
export function isSolanaAddress(value: string): boolean {
  const v = value.trim();
  return v.length >= 32 && v.length <= 44 && BASE58.test(v);
}

export function shortAddress(address: string, size = 4): string {
  if (address.length <= size * 2 + 1) return address;
  return `${address.slice(0, size)}…${address.slice(-size)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function round(n: number, digits = 2): number {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}
