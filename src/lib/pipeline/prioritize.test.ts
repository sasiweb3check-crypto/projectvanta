import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assignPriority, isEarlyBuy } from "./prioritize";

describe("assignPriority", () => {
  it("stores dust with no other signals as priority 0", () => {
    const r = assignPriority({
      boughtEarly: false,
      trackedTokenAppearances: 1,
      profitableHistory: false,
      profitableSampleSize: 0,
      marketCapUsd: 50_000,
      minutesSinceActive: 60 * 48,
      sizeUsd: 2,
    });
    assert.equal(r.priority, 0);
  });

  it("assigns priority 2 for early buys", () => {
    const r = assignPriority({
      boughtEarly: true,
      trackedTokenAppearances: 1,
      profitableHistory: false,
      profitableSampleSize: 0,
      marketCapUsd: 80_000,
      minutesSinceActive: 10,
      sizeUsd: 200,
    });
    assert.equal(r.priority, 2);
    assert.ok(r.reasons.some((x) => x.includes("early")));
  });

  it("assigns priority 3 when profitable + early + meaningful", () => {
    const r = assignPriority({
      boughtEarly: true,
      trackedTokenAppearances: 4,
      profitableHistory: true,
      profitableSampleSize: 12,
      marketCapUsd: 150_000,
      minutesSinceActive: 5,
      sizeUsd: 400,
    });
    assert.equal(r.priority, 3);
  });

  it("assigns priority 1 for recent non-dust activity", () => {
    const r = assignPriority({
      boughtEarly: false,
      trackedTokenAppearances: 1,
      profitableHistory: false,
      profitableSampleSize: 0,
      marketCapUsd: 9_000_000,
      minutesSinceActive: 20,
      sizeUsd: 80,
    });
    assert.equal(r.priority, 1);
  });
});

describe("isEarlyBuy", () => {
  it("is true inside the token-age window", () => {
    assert.equal(isEarlyBuy(10), true);
    assert.equal(isEarlyBuy(120), false);
    assert.equal(isEarlyBuy(null), false);
  });
});
