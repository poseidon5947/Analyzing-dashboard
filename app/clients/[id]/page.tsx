import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireAuth } from "@/lib/auth";
import { clientQualityScore } from "@/lib/client-quality";
import { prisma } from "@/lib/db";
import { computeFunnelMetrics, stageCounts } from "@/lib/metrics";
import { formatMoney, formatRate } from "@/lib/utils";

type Params = Promise<{ id: string }>;

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({ params }: { params: Params }) {
  await requireAuth();
  const { id } = await params;
  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      platform: true,
      jobs: {
        include: {
          proposals: {
            include: {
              teamMember: true,
              contract: true,
              coverLetterTemplate: true
            },
            orderBy: { sentAt: "desc" }
          }
        }
      }
    }
  });
  if (!client) notFound();
  const proposals = client.jobs.flatMap((job) => job.proposals.map((proposal) => ({ ...proposal, job })));
  const metrics = computeFunnelMetrics(proposals);
  const score = clientQualityScore(client);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{client.companyName ?? client.name ?? "Unknown client"}</h1>
          <p className="text-sm text-muted-foreground">{client.countryName} · {client.platform.name}</p>
        </div>
        <Badge title={`Hire ${score.components.hireRate.toFixed(1)}, verified ${score.components.paymentVerified.toFixed(1)}, spent ${score.components.totalSpent.toFixed(1)}, hourly ${score.components.avgHourlyPaid.toFixed(1)}, reviews ${score.components.reviewCount.toFixed(1)}`}>Quality {score.total}/100</Badge>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <Card><CardHeader><CardTitle>Our Bids</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{metrics.sent}</CardContent></Card>
        <Card><CardHeader><CardTitle>Win Rate</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{formatRate(metrics.won.numerator, metrics.won.denominator)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Total Earned</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{formatMoney(proposals.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0))}</CardContent></Card>
        <Card><CardHeader><CardTitle>Tier</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{client.internalTier}</CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Funnel Per Bid</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {stageCounts(proposals).map((stage) => <Badge key={stage.stage}>{stage.stage}: {stage.count}</Badge>)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Bid History</CardTitle></CardHeader>
        <CardContent className="overflow-auto">
          <Table>
            <THead><TR><TH>Sent</TH><TH>Job</TH><TH>Member</TH><TH>Template</TH><TH>Outcome</TH><TH>Earnings</TH><TH>Feedback</TH></TR></THead>
            <TBody>
              {proposals.map((proposal) => (
                <TR key={proposal.id}>
                  <TD>{proposal.sentAt.toLocaleDateString()}</TD>
                  <TD>{proposal.job.title}</TD>
                  <TD>{proposal.teamMember.name}</TD>
                  <TD>{proposal.coverLetterTemplate?.name ?? "None"}</TD>
                  <TD>{proposal.wonAt ? "Won" : proposal.lostAt ? "Lost" : "Open"}</TD>
                  <TD>{formatMoney(proposal.contract?.totalEarnedUsd)}</TD>
                  <TD>{proposal.contract?.clientFeedbackScore ? `${(proposal.contract.clientFeedbackScore / 10).toFixed(1)}/5` : "-"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">{client.internalNotes ?? "No internal notes yet."}</CardContent>
      </Card>
    </div>
  );
}
