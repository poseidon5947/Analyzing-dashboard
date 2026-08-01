import { computeFunnelMetrics, type MetricsProposal } from "@/lib/metrics";

export type InsightProposal = MetricsProposal & {
  sentAt: Date;
  coverLetterTemplateId?: string | null;
  coverLetterTemplateName?: string | null;
  job: {
    category: string;
    budgetMinUsd?: number | null;
    budgetMaxUsd?: number | null;
    budgetType: "FIXED" | "HOURLY" | "UNKNOWN";
    experienceLevel: "ENTRY" | "INTERMEDIATE" | "EXPERT";
    proposalCountAtBid?: number | null;
    platform: { name: string };
    client?: {
      country: string;
      countryName: string;
      hireRate?: number | null;
    } | null;
  };
};

export type InsightCard = {
  id: string;
  severity: "positive" | "negative" | "action";
  title: string;
  body: string;
  sampleSize: number;
  href: string;
};

const MIN_SAMPLE = 15;

function pct(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function groupBy<T>(items: T[], getKey: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = getKey(item);
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return map;
}

function budgetBand(proposal: InsightProposal) {
  const midpoint = proposal.job.budgetMinUsd && proposal.job.budgetMaxUsd
    ? (proposal.job.budgetMinUsd + proposal.job.budgetMaxUsd) / 2
    : proposal.job.budgetMinUsd ?? proposal.job.budgetMaxUsd ?? 0;
  if (midpoint < 1000_00) return "Under $1k";
  if (midpoint < 5000_00) return "$1k-$5k";
  if (midpoint < 10000_00) return "$5k-$10k";
  return "$10k+";
}

function hireRateBand(value?: number | null) {
  if (value === null || value === undefined) return "Unknown hire rate";
  if (value < 35) return "Hire rate under 35%";
  if (value < 70) return "Hire rate 35%-70%";
  return "Hire rate 70%+";
}

function relativeBidBand(proposal: InsightProposal) {
  const midpoint = proposal.job.budgetMinUsd && proposal.job.budgetMaxUsd
    ? (proposal.job.budgetMinUsd + proposal.job.budgetMaxUsd) / 2
    : proposal.job.budgetMaxUsd ?? proposal.job.budgetMinUsd ?? 0;
  if (midpoint <= 0) return "No posted budget";
  const ratio = proposal.bidAmountUsd / midpoint;
  if (ratio < 0.7) return "Under 70%";
  if (ratio < 0.9) return "70%-90%";
  if (ratio <= 1.1) return "90%-110%";
  return "Over 110%";
}

function competitionBand(value?: number | null) {
  if (value === null || value === undefined) return "Unknown competition";
  if (value < 10) return "Under 10 proposals";
  if (value < 25) return "10-24 proposals";
  if (value < 50) return "25-49 proposals";
  return "50+ proposals";
}

function segmentInsights(
  proposals: InsightProposal[],
  baseline: number,
  segmentName: string,
  getKey: (proposal: InsightProposal) => string,
  queryParam: string
): InsightCard[] {
  return [...groupBy(proposals, getKey).entries()]
    .flatMap(([key, group]) => {
      if (group.length < MIN_SAMPLE) return [];
      const rate = computeFunnelMetrics(group).won.rate;
      const diff = Math.abs(rate - baseline);
      const ratio = baseline === 0 ? Number.POSITIVE_INFINITY : rate / baseline;
      const inverseRatio = rate === 0 ? Number.POSITIVE_INFINITY : baseline / rate;
      if (diff < 0.1 && ratio < 1.5 && inverseRatio < 1.5) return [];
      const positive = rate > baseline;
      const severity: InsightCard["severity"] = positive ? "positive" : "negative";
      return [{
        id: `${segmentName}-${key}`,
        severity,
        title: `${key} ${positive ? "beats" : "trails"} baseline`,
        body: `${segmentName} win rate is ${pct(rate)} vs overall ${pct(baseline)} across ${group.length} proposals.`,
        sampleSize: group.length,
        href: `/proposals?${queryParam}=${encodeURIComponent(key)}`
      }];
    })
    .sort((a, b) => b.sampleSize - a.sampleSize);
}

export function generateInsights(proposals: InsightProposal[], now = new Date()): InsightCard[] {
  const baseline = computeFunnelMetrics(proposals).won.rate;
  const cards: InsightCard[] = [
    ...segmentInsights(proposals, baseline, "Country", (proposal) => proposal.job.client?.countryName ?? "Unknown", "country"),
    ...segmentInsights(proposals, baseline, "Category", (proposal) => proposal.job.category, "category"),
    ...segmentInsights(proposals, baseline, "Budget band", budgetBand, "budgetBand"),
    ...segmentInsights(proposals, baseline, "Experience level", (proposal) => proposal.job.experienceLevel, "experience"),
    ...segmentInsights(proposals, baseline, "Platform", (proposal) => proposal.job.platform.name, "platform")
  ];

  for (const [template, group] of groupBy(proposals, (proposal) => proposal.coverLetterTemplateName ?? "No template")) {
    if (group.length < MIN_SAMPLE) continue;
    const replyRate = computeFunnelMetrics(group).replied.rate;
    const baselineReply = computeFunnelMetrics(proposals).replied.rate;
    if (Math.abs(replyRate - baselineReply) >= 0.1 || replyRate / Math.max(baselineReply, 0.001) >= 1.5) {
      cards.push({
        id: `template-${template}`,
        severity: replyRate >= baselineReply ? "positive" : "negative",
        title: `${template} reply pattern`,
        body: `${template} reply rate is ${pct(replyRate)} vs baseline ${pct(baselineReply)} across ${group.length} proposals.`,
        sampleSize: group.length,
        href: `/proposals?template=${encodeURIComponent(template)}`
      });
    }
  }

  const dayFormatter = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });
  cards.push(...segmentInsights(proposals, computeFunnelMetrics(proposals).replied.rate, "Send day", (proposal) => dayFormatter.format(proposal.sentAt), "sentDay"));
  cards.push(...segmentInsights(proposals, computeFunnelMetrics(proposals).replied.rate, "Send hour", (proposal) => `${proposal.sentAt.getUTCHours()}:00 UTC`, "sentHour"));
  cards.push(...segmentInsights(proposals, baseline, "Client hire-rate band", (proposal) => hireRateBand(proposal.job.client?.hireRate), "hireRateBand"));
  cards.push(...segmentInsights(proposals, baseline, "Bid vs budget", relativeBidBand, "bidBand"));
  cards.push(...segmentInsights(proposals, baseline, "Competition band", (proposal) => competitionBand(proposal.job.proposalCountAtBid), "competition"));

  const stale = proposals.filter((proposal) => !proposal.wonAt && !proposal.lostAt && now.getTime() - proposal.sentAt.getTime() > 30 * 86_400_000);
  if (stale.length > 0) {
    cards.unshift({
      id: "stale-followup",
      severity: "action",
      title: "Stale proposals need cleanup",
      body: `${stale.length} open proposals are older than 30 days. Follow up or close them out so pipeline value stays honest.`,
      sampleSize: stale.length,
      href: "/proposals?stage=stale"
    });
  }

  return cards.slice(0, 24);
}
