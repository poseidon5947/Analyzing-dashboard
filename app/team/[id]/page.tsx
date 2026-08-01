import { notFound } from "next/navigation";
import { FunnelChart, TrendChart } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { computeFunnelMetrics, stageCounts, type MetricsProposal } from "@/lib/metrics";
import { formatMoney, formatRate } from "@/lib/utils";

type Params = Promise<{ id: string }>;

export const dynamic = "force-dynamic";

export default async function TeamProfilePage({ params }: { params: Params }) {
  await requireAuth();
  const { id } = await params;
  const member = await prisma.teamMember.findUnique({
    where: { id },
    include: {
      proposals: {
        include: {
          contract: true,
          coverLetterTemplate: true,
          job: { include: { client: true, platform: true } }
        },
        orderBy: { sentAt: "asc" }
      }
    }
  });
  if (!member) notFound();
  const metrics = computeFunnelMetrics(member.proposals);
  const byCategory = grouped(member.proposals, (proposal) => proposal.job.category);
  const byCountry = grouped(member.proposals, (proposal) => proposal.job.client?.countryName ?? "Unknown");
  const byTemplate = grouped(member.proposals, (proposal) => proposal.coverLetterTemplate?.name ?? "No template");
  const trend = byMonth(member.proposals);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{member.name}</h1>
        <p className="text-sm text-muted-foreground">{member.role.toLowerCase()} · {member.email}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <Card><CardHeader><CardTitle>Sent</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{metrics.sent}</CardContent></Card>
        <Card><CardHeader><CardTitle>Reply Rate</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{formatRate(metrics.replied.numerator, metrics.replied.denominator)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Win Rate</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{formatRate(metrics.won.numerator, metrics.won.denominator)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Earnings</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{formatMoney(member.proposals.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0))}</CardContent></Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <FunnelChart data={stageCounts(member.proposals)} />
        <TrendChart data={trend} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Ranking title="Best/Worst Categories" rows={byCategory} />
        <Ranking title="Client Countries" rows={byCountry} />
        <Ranking title="Template Performance" rows={byTemplate} />
      </div>
      <Card>
        <CardHeader><CardTitle>What's Working / What Isn't</CardTitle></CardHeader>
        <CardContent className="grid gap-2 text-sm">
          <p>{bestLine("working", byCategory)}</p>
          <p>{bestLine("country", byCountry)}</p>
          <p>{metrics.staleCount > 0 ? `${metrics.staleCount} stale proposals should be followed up or closed.` : "No stale proposal cleanup pressure right now."}</p>
        </CardContent>
      </Card>
    </div>
  );
}

function grouped<T extends MetricsProposal & { contract?: { totalEarnedUsd: number } | null }>(items: T[], getKey: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(getKey(item), [...(groups.get(getKey(item)) ?? []), item]);
  return [...groups.entries()].map(([label, group]) => {
    const metrics = computeFunnelMetrics(group);
    const earned = group.reduce((sum, item) => sum + (item.contract?.totalEarnedUsd ?? 0), 0);
    return { label, sent: group.length, reply: metrics.replied, win: metrics.won, earned };
  }).sort((a, b) => b.win.rate - a.win.rate);
}

function byMonth(proposals: Array<{ sentAt: Date; repliedAt: Date | null; wonAt: Date | null; bidAmountUsd: number }>) {
  const labels = [...new Set(proposals.map((proposal) => proposal.sentAt.toISOString().slice(0, 7)))];
  return labels.map((label) => {
    const group = proposals.filter((proposal) => proposal.sentAt.toISOString().startsWith(label));
    const metrics = computeFunnelMetrics(group);
    return { label, sent: group.length, replyRate: metrics.replied.rate, winRate: metrics.won.rate };
  }).slice(-18);
}

function Ranking({ title, rows }: { title: string; rows: ReturnType<typeof grouped> }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="overflow-auto">
        <Table>
          <THead><TR><TH>Segment</TH><TH>Sent</TH><TH>Reply</TH><TH>Win</TH></TR></THead>
          <TBody>
            {rows.slice(0, 8).map((row) => (
              <TR key={row.label}>
                <TD>{row.label} {row.sent < 15 ? <Badge>low sample</Badge> : null}</TD>
                <TD>{row.sent}</TD>
                <TD>{formatRate(row.reply.numerator, row.reply.denominator)}</TD>
                <TD>{formatRate(row.win.numerator, row.win.denominator)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function bestLine(kind: string, rows: ReturnType<typeof grouped>) {
  const strong = rows.find((row) => row.sent >= 15);
  if (!strong) return `Need at least 15 proposals in a segment before calling a ${kind} pattern.`;
  return `${strong.label} is the strongest ${kind} segment at ${formatRate(strong.win.numerator, strong.win.denominator)}.`;
}
