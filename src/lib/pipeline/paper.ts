/**
 * Realistic paper execution — slippage estimate, fees, point-in-time marks.
 * Paper / Degen mode only. Do not build automatic real trading.
 */

import { PAPER } from "@/lib/config";
import { clamp, round } from "@/lib/solana";

export type FillEstimate = {
  fillPrice: number;
  tokensReceived: number;
  slippageBps: number;
  feeBps: number;
  costUsd: number;
};

export function estimateSlippageBps(sizeUsd: number, liquidityUsd: number | null): number {
  if (liquidityUsd == null || liquidityUsd < PAPER.minLiquidityUsd) {
    return PAPER.maxSlippageBps;
  }
  const raw = (sizeUsd / liquidityUsd) * PAPER.slippageK;
  return Math.round(clamp(raw, 5, PAPER.maxSlippageBps));
}

export function estimateFill(params: {
  markPrice: number;
  sizeUsd: number;
  liquidityUsd: number | null;
  mode: "PAPER" | "DEGEN";
  side: "buy" | "sell";
}): FillEstimate {
  const feeBps = params.mode === "DEGEN" ? PAPER.degenFeeBps : PAPER.defaultFeeBps;
  const slippageBps = estimateSlippageBps(params.sizeUsd, params.liquidityUsd);
  const impact = (slippageBps + feeBps) / 10_000;
  const fillPrice =
    params.side === "buy"
      ? params.markPrice * (1 + impact)
      : params.markPrice * (1 - impact);
  const tokensReceived = fillPrice > 0 ? params.sizeUsd / fillPrice : 0;
  return {
    fillPrice: round(fillPrice, 10),
    tokensReceived: round(tokensReceived, 8),
    slippageBps,
    feeBps,
    costUsd: params.sizeUsd,
  };
}

export type Mark = { t: string; price: number; equityUsd: number; multiple: number };

export function markPosition(params: {
  tokensReceived: number;
  entryPrice: number;
  markPrice: number;
  sizeUsd: number;
  now?: Date;
}): Mark {
  const equityUsd = params.tokensReceived * params.markPrice;
  const multiple = params.sizeUsd > 0 ? equityUsd / params.sizeUsd : 0;
  return {
    t: (params.now ?? new Date()).toISOString(),
    price: params.markPrice,
    equityUsd: round(equityUsd, 4),
    multiple: round(multiple, 4),
  };
}

export function realizedPnl(params: {
  sizeUsd: number;
  tokensReceived: number;
  exitFillPrice: number;
}): number {
  return round(params.tokensReceived * params.exitFillPrice - params.sizeUsd, 4);
}
