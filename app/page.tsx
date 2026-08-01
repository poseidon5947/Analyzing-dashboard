import { format } from "date-fns";
import { Activity, AlertTriangle, BriefcaseBusiness, DollarSign, MessageCircle, Target, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { FunnelChart, TrendChart } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseDateRange, previousRange, rangeHref, whereSentInRange } from "@/lib/date-range";
import { computeFunnelMetrics, stageCounts } from "@/lib/metrics";
import { formatMoney, formatRate } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const presets = [
  ["7d", "Last 7"],
  ["30d", "Last 30"],
  ["90d", "Last 90"],
  ["ytd", "YTD"],
  ["all", "All"]
] as const;

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: SearchParams }) {
  await requireAuth();
  const params = await searchParams;
  const range = parseDateRange(params);
  const where = whereSentInRange(range);
  const previous = previousRange(range);
  const previousWhere = previous ? { sentAt: { gte: previous.from, lte: previous.to } } : {};

  const [proposals, previousProposals, activeContracts, activity] = await Promise.all([
    prisma.proposal.findMany({ where, include: { contract: true, teamMember: true, job: { include: { platform: true, client: true } } } }),
    prisma.proposal.findMany({ where: previousWhere, include: { contract: true } }),
    prisma.contract.findMany({ where: { status: "ACTIVE" } }),
    prisma.activityLog.findMany({ orderBy: { at: "desc" }, take: 12 })
  ]);
  const metrics = computeFunnelMetrics(proposals);
  const previousMetrics = computeFunnelMetrics(previousProposals);
  const totalEarned = proposals.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0);
  const previousEarned = previousProposals.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0);
  const avgDeal = metrics.avgWonDealSize ?? 0;

  const leaderboard = new Map<string, typeof proposals>();
  for (const proposal of proposals) {
    leaderboard.set(proposal.teamMember.name, [...(leaderboard.get(proposal.teamMember.name) ?? []), proposal]);
  }
  const leaderboardRows = [...leaderboard.entries()].map(([member, group]) => {
    const memberMetrics = computeFunnelMetrics(group);
    return {
      member,
      sent: group.length,
      reply: memberMetrics.replied,
      win: memberMetrics.won,
      earned: group.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0),
      epc: memberMetrics.earningsPerConnect
    };
  }).sort((a, b) => b.earned - a.earned);

  const trend = [...new Map(proposals.map((proposal) => [format(proposal.sentAt, range.preset === "90d" || range.preset === "all" ? "yyyy-MM" : "MMM d"), [] as typeof proposals])).keys()]
    .map((label) => {
      const group = proposals.filter((proposal) => format(proposal.sentAt, range.preset === "90d" || range.preset === "all" ? "yyyy-MM" : "MMM d") === label);
      const groupMetrics = computeFunnelMetrics(group);
      return { label, sent: group.length, replyRate: groupMetrics.replied.rate, winRate: groupMetrics.won.rate };
    })
    .slice(-24);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">All rates include denominators and are computed from funnel events.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {presets.map(([key, label]) => (
            <Button key={key} asChild size="sm" variant={range.preset === key ? "default" : "outline"}>
              <Link href={rangeHref(key)}>{label}</Link>
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Activity} label="Proposals Sent" value={`${metrics.sent}`} delta={delta(metrics.sent, previousMetrics.sent)} />
        <Kpi icon={MessageCircle} label="Chat Receive Rate" value={formatRate(metrics.replied.numerator, metrics.replied.denominator)} delta={delta(metrics.replied.rate, previousMetrics.replied.rate, true)} />
        <Kpi icon={Target} label="Win Rate" value={formatRate(metrics.won.numerator, metrics.won.denominator)} delta={delta(metrics.won.rate, previousMetrics.won.rate, true)} />
        <Kpi icon={BriefcaseBusiness} label="Active Contracts" value={`${activeContracts.length}`} delta="live" />
        <Kpi icon={DollarSign} label="Total Earned" value={formatMoney(totalEarned)} delta={delta(totalEarned, previousEarned)} />
        <Kpi icon={TrendingUp} label="Avg Deal Size" value={formatMoney(avgDeal)} delta={delta(avgDeal, previousMetrics.avgWonDealSize ?? 0)} />
        <Kpi icon={AlertTriangle} label="Cost per Win" value={metrics.costPerWin === null ? "$0" : `${metrics.costPerWin.toFixed(1)} connects`} delta={metrics.staleCount ? `${metrics.staleCount} stale` : "clean"} />
        <Kpi icon={Users} label="Pipeline Value" value={formatMoney(metrics.pipelineValue)} delta="open bids" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <FunnelChart data={stageCounts(proposals)} />
        <TrendChart data={trend} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader><CardTitle>Team Leaderboard</CardTitle></CardHeader>
          <CardContent className="overflow-auto">
            <Table>
              <THead><TR><TH>Member</TH><TH>Sent</TH><TH>Reply rate</TH><TH>Win rate</TH><TH>Earned</TH><TH>Earnings/connect</TH></TR></THead>
              <TBody>
                {leaderboardRows.map((row) => (
                  <TR key={row.member}>
                    <TD className="font-medium">
                      {row.member} {row.sent < 15 ? <Badge className="ml-2" title="Rates on fewer than 15 proposals are noisy.">low sample</Badge> : null}
                    </TD>
                    <TD>{row.sent}</TD>
                    <TD>{formatRate(row.reply.numerator, row.reply.denominator)}</TD>
                    <TD>{formatRate(row.win.numerator, row.win.denominator)}</TD>
                    <TD>{formatMoney(row.earned)}</TD>
                    <TD>{row.epc === null ? "$0" : formatMoney(row.epc)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent Activity</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            {activity.map((item) => (
              <div key={item.id} className="rounded-md border p-3 text-sm">
                <div className="font-medium">{item.entity} {item.action}</div>
                <div className="text-xs text-muted-foreground">{item.at.toLocaleString()}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function delta(current: number, previous: number, percentage = false) {
  if (previous === 0) return current === 0 ? "0" : "new";
  const change = current - previous;
  return percentage ? `${(change * 100).toFixed(1)} pts` : `${((change / previous) * 100).toFixed(1)}%`;
}

function Kpi({ icon: Icon, label, value, delta: deltaValue }: { icon: React.ElementType; label: string; value: string; delta: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
          {label}
          <Icon className="h-4 w-4" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        <div className="mt-2 h-1.5 rounded-full bg-muted">
          <div className="h-1.5 w-2/3 rounded-full bg-primary" />
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{deltaValue} vs previous period</div>
      </CardContent>
    </Card>
  );
}
