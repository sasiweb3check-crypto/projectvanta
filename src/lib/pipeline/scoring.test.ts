import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeFinalScore, sourceAlphaFromEvents } from "./scoring";

describe("computeFinalScore", () => {
  it("does not let low-confidence confluence dominate source alpha", () => {
    const highSource = computeFinalScore({
      sourceAlpha: { value: 90, confidence: 0.9 },
      independentConfluence: { value: 90, confidence: 0.1 },
      rawConfluence: 90,
      survival: { value: 50, confidence: 0.5 },
      momentum: { value: 50, confidence: 0.5 },
      entryQuality: { value: 50, confidence: 0.5 },
    });
    const highConfluence = computeFinalScore({
      sourceAlpha: { value: 90, confidence: 0.1 },
      independentConfluence: { value: 90, confidence: 0.9 },
      rawConfluence: 90,
      survival: { value: 50, confidence: 0.5 },
      momentum: { value: 50, confidence: 0.5 },
      entryQuality: { value: 50, confidence: 0.5 },
    });
    assert.ok(highSource.breakdown.weightsUsed.sourceAlpha >
      highSource.breakdown.weightsUsed.independentConfluence);
    assert.ok(
      highConfluence.breakdown.weightsUsed.independentConfluence >
        highConfluence.breakdown.weightsUsed.sourceAlpha,
    );
    assert.ok(highSource.finalScore > 50);
  });
});

describe("sourceAlphaFromEvents", () => {
  it("is zero without source buys", () => {
    const s = sourceAlphaFromEvents({
      sourceBuyCount: 0,
      sourceSellCount: 0,
      latestSourceQuality: null,
      hoursSinceLastSource: null,
    });
    assert.equal(s.value, 0);
    assert.equal(s.confidence, 0);
  });
});
