import { describe, expect, it } from "vitest";
import { clientQualityScore } from "@/lib/client-quality";

describe("clientQualityScore", () => {
  it("scores unknown clients low but safely", () => {
    const score = clientQualityScore({});
    expect(score.total).toBe(0);
  });

  it("caps and weights all components", () => {
    const score = clientQualityScore({
      hireRate: 100,
      paymentVerified: true,
      totalSpentUsd: 1_000_000_00,
      avgHourlyPaidUsd: 150_00,
      reviewCount: 300
    });
    expect(score.total).toBe(100);
    expect(score.components.hireRate).toBe(30);
    expect(score.components.paymentVerified).toBe(20);
  });
});
