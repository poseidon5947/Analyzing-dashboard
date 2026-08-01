import { describe, expect, it } from "vitest";
import { generateInsights, type InsightProposal } from "@/lib/insights";

function makeProposal(index: number, countryName: string, won: boolean): InsightProposal {
  const sentAt = new Date(`2026-01-${String((index % 28) + 1).padStart(2, "0")}T10:00:00Z`);
  return {
    bidAmountUsd: 1000_00,
    connectsSpent: 8,
    sentAt,
    repliedAt: index % 2 === 0 ? new Date(sentAt.getTime() + 3_600_000) : null,
    wonAt: won ? new Date(sentAt.getTime() + 3 * 86_400_000) : null,
    lostAt: won ? null : new Date(sentAt.getTime() + 5 * 86_400_000),
    coverLetterTemplateName: index < 20 ? "Consultative" : "Short pitch",
    job: {
      category: index < 30 ? "Web Apps" : "Automation",
      budgetMinUsd: 1000_00,
      budgetMaxUsd: 2000_00,
      budgetType: "FIXED",
      experienceLevel: "EXPERT",
      proposalCountAtBid: index,
      platform: { name: "Upwork" },
      client: { country: countryName.slice(0, 2).toUpperCase(), countryName, hireRate: countryName === "United States" ? 90 : 20 }
    }
  };
}

describe("generateInsights", () => {
  it("emits segment insights only when sample and lift thresholds are met", () => {
    const strong = Array.from({ length: 20 }, (_, index) => makeProposal(index, "United States", index < 8));
    const weak = Array.from({ length: 25 }, (_, index) => makeProposal(index + 20, "Lowland", false));
    const cards = generateInsights([...strong, ...weak]);
    expect(cards.some((card) => card.title.includes("United States"))).toBe(true);
    expect(cards.some((card) => card.title.includes("Lowland"))).toBe(true);
  });
});
