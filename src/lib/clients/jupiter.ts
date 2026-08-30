/**
 * Jupiter price — optional, used where DexScreener is thin. Rate-limited.
 */

import { RATE_LIMITS } from "@/lib/config";
import { RateLimiter, withRetry } from "@/lib/rate-limit";

const limiter = new RateLimiter(RATE_LIMITS.jupiterRps);

export async function fetchJupiterPrice(mint: string): Promise<number | null> {
  await limiter.acquire();
  return withRetry(async () => {
    const res = await fetch(`https://api.jup.ag/price/v2?ids=${mint}`);
    if (!res.ok) {
      const err = Object.assign(new Error(`Jupiter HTTP ${res.status}`), { status: res.status });
      throw err;
    }
    const body = (await res.json()) as { data?: Record<string, { price?: string }> };
    const raw = body.data?.[mint]?.price;
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  });
}
