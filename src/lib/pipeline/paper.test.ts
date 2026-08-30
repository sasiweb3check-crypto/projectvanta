import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estimateFill, markPosition, realizedPnl } from "./paper";

describe("paper execution", () => {
  it("buys above mark after slippage and fees", () => {
    const fill = estimateFill({
      markPrice: 1,
      sizeUsd: 500,
      liquidityUsd: 50_000,
      mode: "PAPER",
      side: "buy",
    });
    assert.ok(fill.fillPrice > 1);
    assert.ok(fill.tokensReceived < 500);
    assert.ok(fill.slippageBps > 0);
  });

  it("marks point-in-time equity", () => {
    const mark = markPosition({
      tokensReceived: 100,
      entryPrice: 1,
      markPrice: 2,
      sizeUsd: 100,
    });
    assert.equal(mark.multiple, 2);
    assert.equal(mark.equityUsd, 200);
  });

  it("computes realized pnl after sell fill", () => {
    assert.equal(realizedPnl({ sizeUsd: 100, tokensReceived: 100, exitFillPrice: 1.5 }), 50);
  });
});
