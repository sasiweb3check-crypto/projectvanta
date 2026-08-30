import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeIndependentConfluence, type ConfluenceWallet } from "./confluence";

function w(partial: Partial<ConfluenceWallet> & { walletId: string }): ConfluenceWallet {
  return {
    qualityScore: 80,
    confidence: 0.8,
    sampleSize: 40,
    sizeUsd: 200,
    timestamp: Date.now() - 60_000,
    tokenAgeHoursAtEntry: 1,
    ...partial,
  };
}

describe("computeIndependentConfluence", () => {
  it("discounts same-cluster wallets vs raw sum", () => {
    const now = Date.now();
    const result = computeIndependentConfluence(
      [
        w({ walletId: "a", clusterId: "c1", timestamp: now - 30_000 }),
        w({ walletId: "b", clusterId: "c1", timestamp: now - 20_000 }),
      ],
      now,
    );
    assert.ok(result.independentConfluence < result.rawConfluence);
    assert.equal(result.eligibleCount, 2);
    const discounted = result.discounts.find((d) => d.walletId === "b");
    assert.ok(discounted && discounted.factor < 1);
  });

  it("excludes dust from eligibility", () => {
    const now = Date.now();
    const result = computeIndependentConfluence(
      [w({ walletId: "dust", sizeUsd: 1, timestamp: now - 10_000 })],
      now,
    );
    assert.equal(result.eligibleCount, 0);
    assert.equal(result.independentConfluence, 0);
  });

  it("discounts tight coordinated timing", () => {
    const now = Date.now();
    const result = computeIndependentConfluence(
      [
        w({ walletId: "a", timestamp: now - 2000 }),
        w({ walletId: "b", timestamp: now - 1500 }),
      ],
      now,
    );
    const later = result.discounts.find((d) => d.walletId === "b");
    assert.ok(later && later.reasons.includes("tight coordinated timing"));
  });
});
