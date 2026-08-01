import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireAuth } from "@/lib/auth";
import { clientQualityScore } from "@/lib/client-quality";
import { prisma } from "@/lib/db";
import { computeFunnelMetrics } from "@/lib/metrics";
import { formatMoney, formatRate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  await requireAuth();
  const clients = await prisma.client.findMany({
    include: {
      platform: true,
      jobs: {
        include: {
          proposals: { include: { contract: true } }
        }
      }
    },
    orderBy: [{ internalTier: "asc" }, { countryName: "asc" }]
  });

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Client Intelligence</h1>
        <p className="text-sm text-muted-foreground">Quality score is weighted and inspectable; our rates still come from proposal events.</p>
      </div>
      <Card>
        <CardContent className="overflow-auto pt-4">
          <Table>
            <THead>
              <TR>
                <TH>Client</TH><TH>Country</TH><TH>Platform</TH><TH>Hire rate</TH><TH>Spent</TH><TH>Verified</TH><TH>Our bids</TH><TH>Win rate</TH><TH>Earned</TH><TH>Tier</TH><TH>Quality</TH>
              </TR>
            </THead>
            <TBody>
              {clients.map((client) => {
                const proposals = client.jobs.flatMap((job) => job.proposals);
                const metrics = computeFunnelMetrics(proposals);
                const earned = proposals.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0);
                const score = clientQualityScore(client);
                const title = `Hire rate ${score.components.hireRate.toFixed(1)}/30, payment ${score.components.paymentVerified.toFixed(1)}/20, spent ${score.components.totalSpent.toFixed(1)}/20, hourly ${score.components.avgHourlyPaid.toFixed(1)}/15, reviews ${score.components.reviewCount.toFixed(1)}/15`;
                return (
                  <TR key={client.id}>
                    <TD><Link className="font-medium hover:underline" href={`/clients/${client.id}`}>{client.companyName ?? client.name ?? "Unknown client"}</Link></TD>
                    <TD>{client.country} · {client.countryName}</TD>
                    <TD>{client.platform.name}</TD>
                    <TD>{client.hireRate ?? 0}%</TD>
                    <TD>{formatMoney(client.totalSpentUsd)}</TD>
                    <TD>{client.paymentVerified ? <CheckCircle2 className="h-4 w-4 text-primary" /> : client.paymentVerified === false ? <XCircle className="h-4 w-4 text-destructive" /> : <HelpCircle className="h-4 w-4 text-muted-foreground" />}</TD>
                    <TD>{metrics.sent}</TD>
                    <TD className={metrics.sent < 15 ? "text-muted-foreground" : ""}>{formatRate(metrics.won.numerator, metrics.won.denominator)} {metrics.sent < 15 ? <Badge title="Rates on fewer than 15 proposals are noisy.">low sample</Badge> : null}</TD>
                    <TD>{formatMoney(earned)}</TD>
                    <TD><Badge>{client.internalTier}</Badge></TD>
                    <TD><Badge title={title}>{score.total}/100</Badge></TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
