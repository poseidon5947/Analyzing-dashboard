import { describe, expect, it } from "vitest";
import { computeFunnelMetrics, isStaleProposal, type MetricsProposal } from "@/lib/metrics";

const base = new Date("2026-01-01T00:00:00.000Z");

function proposal(overrides: Partial<MetricsProposal> = {}): MetricsProposal {
  return {
    bidAmountUsd: 1000_00,
    connectsSpent: 10,
    sentAt: base,
    ...overrides
  };
}

describe("computeFunnelMetrics", () => {
  it("handles empty arrays without division by zero", () => {
    const metrics = computeFunnelMetrics([]);
    expect(metrics.sent).toBe(0);
    expect(metrics.won.rate).toBe(0);
    expect(metrics.costPerWin).toBeNull();
    expect(metrics.earningsPerConnect).toBeNull();
  });

  it("computes all-won funnels", () => {
    const metrics = computeFunnelMetrics([
      proposal({
        viewedAt: new Date("2026-01-01T01:00:00Z"),
        repliedAt: new Date("2026-01-01T02:00:00Z"),
        interviewAt: new Date("2026-01-02T00:00:00Z"),
        offerAt: new Date("2026-01-03T00:00:00Z"),
        wonAt: new Date("2026-01-04T00:00:00Z"),
        contract: { totalEarnedUsd: 1200_00 }
      })
    ]);
    expect(metrics.viewed.rate).toBe(1);
    expect(metrics.won.rate).toBe(1);
    expect(metrics.replyToWin.rate).toBe(1);
    expect(metrics.avgTimeToFirstReplyHours).toBe(2);
    expect(metrics.avgTimeToCloseDays).toBe(3);
    expect(metrics.costPerWin).toBe(10);
    expect(metrics.earningsPerConnect).toBe(12000);
  });

  it("keeps all-lost proposals in denominators", () => {
    const metrics = computeFunnelMetrics([
      proposal({ lostAt: new Date("2026-01-08T00:00:00Z") }),
      proposal({ lostAt: new Date("2026-01-09T00:00:00Z") })
    ]);
    expect(metrics.won.denominator).toBe(2);
    expect(metrics.won.numerator).toBe(0);
    expect(metrics.pipelineValue).toBe(0);
  });

  it("flags stale open proposals", () => {
    expect(isStaleProposal(proposal(), new Date("2026-02-02T00:00:01Z"))).toBe(true);
    expect(isStaleProposal(proposal({ wonAt: new Date("2026-01-05T00:00:00Z") }), new Date("2026-02-02T00:00:01Z"))).toBe(false);
  });

  it("uses UTC-safe date math across timezone-looking inputs", () => {
    const metrics = computeFunnelMetrics([
      proposal({
        sentAt: new Date("2026-03-08T06:30:00.000Z"),
        repliedAt: new Date("2026-03-08T08:30:00.000Z")
      })
    ]);
    expect(metrics.avgTimeToFirstReplyHours).toBe(2);
  });
});
