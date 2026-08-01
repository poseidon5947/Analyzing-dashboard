export type MetricsContract = {
  totalEarnedUsd: number;
  totalValue?: number | null;
};

export type MetricsProposal = {
  id?: string;
  bidAmountUsd: number;
  connectsSpent?: number | null;
  sentAt: Date;
  viewedAt?: Date | null;
  repliedAt?: Date | null;
  interviewAt?: Date | null;
  offerAt?: Date | null;
  wonAt?: Date | null;
  lostAt?: Date | null;
  contract?: MetricsContract | null;
};

export type RateMetric = {
  numerator: number;
  denominator: number;
  rate: number;
};

export type FunnelMetrics = {
  sent: number;
  viewed: RateMetric;
  replied: RateMetric;
  interview: RateMetric;
  offer: RateMetric;
  won: RateMetric;
  replyToWin: RateMetric;
  avgTimeToFirstReplyHours: number | null;
  avgTimeToCloseDays: number | null;
  costPerWin: number | null;
  earningsPerConnect: number | null;
  avgWonDealSize: number | null;
  pipelineValue: number;
  staleCount: number;
};

export const DEFAULT_STALE_DAYS = 30;

function rate(numerator: number, denominator: number): RateMetric {
  return {
    numerator,
    denominator,
    rate: denominator === 0 ? 0 : numerator / denominator
  };
}

function mean(values: number[]) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function isStaleProposal(
  proposal: Pick<MetricsProposal, "sentAt" | "wonAt" | "lostAt">,
  now = new Date(),
  staleDays = DEFAULT_STALE_DAYS
) {
  if (proposal.wonAt || proposal.lostAt) return false;
  const ageMs = now.getTime() - proposal.sentAt.getTime();
  return ageMs > staleDays * 24 * 60 * 60 * 1000;
}

export function computeFunnelMetrics(
  proposals: MetricsProposal[],
  now = new Date(),
  staleDays = DEFAULT_STALE_DAYS
): FunnelMetrics {
  const sent = proposals.length;
  const viewedCount = proposals.filter((proposal) => proposal.viewedAt).length;
  const repliedCount = proposals.filter((proposal) => proposal.repliedAt).length;
  const interviewCount = proposals.filter((proposal) => proposal.interviewAt).length;
  const offerCount = proposals.filter((proposal) => proposal.offerAt).length;
  const wonCount = proposals.filter((proposal) => proposal.wonAt).length;
  const totalConnects = proposals.reduce((sum, proposal) => sum + (proposal.connectsSpent ?? 0), 0);
  const totalEarned = proposals.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0);
  const wonDealSizes = proposals
    .filter((proposal) => proposal.wonAt)
    .map((proposal) => proposal.contract?.totalValue ?? proposal.contract?.totalEarnedUsd ?? proposal.bidAmountUsd);
  const replyHours = proposals
    .filter((proposal) => proposal.repliedAt)
    .map((proposal) => ((proposal.repliedAt as Date).getTime() - proposal.sentAt.getTime()) / 3_600_000)
    .filter((value) => value >= 0);
  const closeDays = proposals
    .filter((proposal) => proposal.wonAt)
    .map((proposal) => ((proposal.wonAt as Date).getTime() - proposal.sentAt.getTime()) / 86_400_000)
    .filter((value) => value >= 0);
  const pipelineValue = proposals
    .filter((proposal) => !proposal.wonAt && !proposal.lostAt)
    .reduce((sum, proposal) => sum + proposal.bidAmountUsd, 0);

  return {
    sent,
    viewed: rate(viewedCount, sent),
    replied: rate(repliedCount, sent),
    interview: rate(interviewCount, sent),
    offer: rate(offerCount, sent),
    won: rate(wonCount, sent),
    replyToWin: rate(wonCount, repliedCount),
    avgTimeToFirstReplyHours: mean(replyHours),
    avgTimeToCloseDays: mean(closeDays),
    costPerWin: wonCount === 0 ? null : totalConnects / wonCount,
    earningsPerConnect: totalConnects === 0 ? null : totalEarned / totalConnects,
    avgWonDealSize: mean(wonDealSizes),
    pipelineValue,
    staleCount: proposals.filter((proposal) => isStaleProposal(proposal, now, staleDays)).length
  };
}

export function stageCounts(proposals: MetricsProposal[]) {
  return [
    { stage: "Sent", count: proposals.length },
    { stage: "Viewed", count: proposals.filter((proposal) => proposal.viewedAt).length },
    { stage: "Replied", count: proposals.filter((proposal) => proposal.repliedAt).length },
    { stage: "Interview", count: proposals.filter((proposal) => proposal.interviewAt).length },
    { stage: "Offer", count: proposals.filter((proposal) => proposal.offerAt).length },
    { stage: "Won", count: proposals.filter((proposal) => proposal.wonAt).length }
  ].map((item, index, all) => ({
    ...item,
    conversion: index === 0 || all[index - 1].count === 0 ? 1 : item.count / all[index - 1].count
  }));
}
