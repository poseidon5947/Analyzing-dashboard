import { RankedBarChart } from "@/components/charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { computeFunnelMetrics } from "@/lib/metrics";
import { formatMoney, formatRate } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const dynamic = "force-dynamic";

export default async function GeographyPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAuth();
  const params = await searchParams;
  const metric = typeof params.metric === "string" ? params.metric : "winRate";
  const clients = await prisma.client.findMany({
    include: {
      jobs: {
        include: {
          proposals: { include: { contract: true } }
        }
      }
    }
  });
  const rows = [...new Map(clients.map((client) => [client.countryName, clients.filter((item) => item.countryName === client.countryName)])).entries()]
    .map(([country, group]) => {
      const proposals = group.flatMap((client) => client.jobs.flatMap((job) => job.proposals));
      const metrics = computeFunnelMetrics(proposals);
      const earned = proposals.reduce((sum, proposal) => sum + (proposal.contract?.totalEarnedUsd ?? 0), 0);
      const budgets = group.flatMap((client) => client.jobs.map((job) => (job.budgetMinUsd && job.budgetMaxUsd ? (job.budgetMinUsd + job.budgetMaxUsd) / 2 : job.budgetMinUsd ?? job.budgetMaxUsd ?? 0)));
      const hireRates = group.map((client) => client.hireRate ?? 0);
      const avgBudget = budgets.length ? budgets.reduce((sum, value) => sum + value, 0) / budgets.length : 0;
      const avgHireRate = hireRates.length ? hireRates.reduce((sum, value) => sum + value, 0) / hireRates.length : 0;
      const value = metric === "bids" ? metrics.sent : metric === "replyRate" ? metrics.replied.rate : metric === "avgBudget" ? avgBudget / 100 : metric === "earned" ? earned / 100 : metric === "hireRate" ? avgHireRate : metrics.won.rate;
      return { country, metrics, earned, avgBudget, avgHireRate, value };
    })
    .sort((a, b) => b.value - a.value);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Country Analytics</h1>
        <p className="text-sm text-muted-foreground">Ranked chart replaces a heavy map while preserving sortable country analysis.</p>
      </div>
      <form className="flex gap-2">
        <select name="metric" defaultValue={metric} className="h-9 rounded-md border bg-background px-3 text-sm">
          <option value="bids">Bids sent</option>
          <option value="winRate">Win rate</option>
          <option value="replyRate">Reply rate</option>
          <option value="avgBudget">Avg budget</option>
          <option value="earned">Total earned</option>
          <option value="hireRate">Avg client hire rate</option>
        </select>
        <button className="rounded-md bg-primary px-3 text-sm text-primary-foreground">Apply</button>
      </form>
      <RankedBarChart title="Countries Ranked" data={rows.slice(0, 18).map((row) => ({ country: row.country, value: row.value, sent: row.metrics.sent }))} />
      <Card>
        <CardHeader><CardTitle>Country Table</CardTitle></CardHeader>
        <CardContent className="overflow-auto">
          <Table>
            <THead><TR><TH>Country</TH><TH>Bids</TH><TH>Win rate</TH><TH>Reply rate</TH><TH>Avg budget</TH><TH>Total earned</TH><TH>Avg hire rate</TH></TR></THead>
            <TBody>
              {rows.map((row) => (
                <TR key={row.country} className={row.metrics.sent < 15 ? "text-muted-foreground" : ""}>
                  <TD>{row.country} {row.metrics.sent < 15 ? "(low sample)" : null}</TD>
                  <TD>{row.metrics.sent}</TD>
                  <TD>{formatRate(row.metrics.won.numerator, row.metrics.won.denominator)}</TD>
                  <TD>{formatRate(row.metrics.replied.numerator, row.metrics.replied.denominator)}</TD>
                  <TD>{formatMoney(row.avgBudget)}</TD>
                  <TD>{formatMoney(row.earned)}</TD>
                  <TD>{row.avgHireRate.toFixed(1)}%</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
