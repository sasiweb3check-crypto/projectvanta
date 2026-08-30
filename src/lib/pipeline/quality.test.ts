import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeWalletQuality, sampleConfidence } from "./quality";

describe("wallet quality", () => {
  it("does not let 4 lucky trades outrank 147 similar trades", () => {
    const lucky = computeWalletQuality({
      historicalPerformance: 0.9,
      sampleSize: 4,
      daysSinceLastOutcome: 2,
      entryQuality: 0.8,
    });
    const deep = computeWalletQuality({
      historicalPerformance: 0.9,
      sampleSize: 147,
      daysSinceLastOutcome: 2,
      entryQuality: 0.8,
    });
    assert.ok(deep.qualityScore > lucky.qualityScore);
    assert.ok(sampleConfidence(4) < 0.25);
    assert.ok(sampleConfidence(147) > 0.99);
    assert.ok(lucky.confidence < deep.confidence);
  });

  it("decays stale outcomes", () => {
    const fresh = computeWalletQuality({
      historicalPerformance: 0.7,
      sampleSize: 40,
      daysSinceLastOutcome: 1,
      entryQuality: 0.8,
    });
    const stale = computeWalletQuality({
      historicalPerformance: 0.7,
      sampleSize: 40,
      daysSinceLastOutcome: 90,
      entryQuality: 0.8,
    });
    assert.ok(fresh.qualityScore > stale.qualityScore);
  });
});
