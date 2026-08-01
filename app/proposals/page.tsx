import { Prisma } from "@prisma/client";
import { AlertTriangle, Download, Upload } from "lucide-react";
import Link from "next/link";
import { ProposalQuickAdd } from "@/components/proposal-quick-add";
import { StageButtons } from "@/components/stage-buttons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseDateRange, whereSentInRange } from "@/lib/date-range";
import { computeFunnelMetrics, isStaleProposal } from "@/lib/metrics";
import { budgetBand, formatMoney, formatRate, safeJsonArray } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const dynamic = "force-dynamic";

function param(searchParams: Record<string, string | string[] | undefined>, key: string) {
  const value = searchParams[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function buildQuery(searchParams: Record<string, string | string[] | undefined>) {
  const range = parseDateRange(searchParams);
  const jobFilter: Prisma.JobWhereInput = {
    ...(param(searchParams, "platform") ? { platform: { name: param(searchParams, "platform") } } : {}),
    ...(param(searchParams, "country") ? { client: { countryName: param(searchParams, "country") } } : {}),
    ...(param(searchParams, "category") ? { category: param(searchParams, "category") } : {}),
    ...(param(searchParams, "job") ? { url: param(searchParams, "job") } : {})
  };
  const where: Prisma.ProposalWhereInput = {
    ...whereSentInRange(range),
    ...(param(searchParams, "member") ? { teamMember: { email: param(searchParams, "member") } } : {}),
    ...(param(searchParams, "template") ? { coverLetterTemplate: { name: param(searchParams, "template") } } : {}),
    ...(Object.keys(jobFilter).length ? { job: jobFilter } : {})
  };
  const outcome = param(searchParams, "outcome");
  if (outcome === "won") where.wonAt = { not: null };
  if (outcome === "lost") where.lostAt = { not: null };
  if (outcome === "open") {
    where.wonAt = null;
    where.lostAt = null;
  }
  const stage = param(searchParams, "stage");
  if (stage === "viewedAt") where.viewedAt = { not: null };
  if (stage === "repliedAt") where.repliedAt = { not: null };
  if (stage === "interviewAt") where.interviewAt = { not: null };
  if (stage === "offerAt") where.offerAt = { not: null };
  if (stage === "wonAt") where.wonAt = { not: null };
  if (stage === "lostAt") where.lostAt = { not: null };
  return where;
}

export default async function ProposalsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAuth();
  const params = await searchParams;
  const where = buildQuery(params);
  const page = Math.max(1, Number(param(params, "page") ?? 1));
  const proposals = await prisma.proposal.findMany({
    where,
    include: {
      teamMember: true,
      coverLetterTemplate: true,
      contract: true,
      job: {
        include: {
          platform: true,
          client: true
        }
      }
    },
    orderBy: { sentAt: "desc" },
    skip: (page - 1) * 50,
    take: 50
  });
  const total = await prisma.proposal.count({ where });
  const metrics = computeFunnelMetrics(proposals);
  const platforms = await prisma.platform.findMany({ orderBy: { name: "asc" } });
  const members = await prisma.teamMember.findMany({ orderBy: { name: "asc" } });
  const countries = await prisma.client.findMany({ select: { countryName: true }, distinct: ["countryName"], orderBy: { countryName: "asc" } });

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Proposals</h1>
          <p className="text-sm text-muted-foreground">{total} matching bids. {metrics.staleCount} stale in current page.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm"><Link href="/settings#import"><Upload className="h-4 w-4" /> Import</Link></Button>
          <Button asChild variant="outline" size="sm"><Link href={`/api/export?${new URLSearchParams(params as Record<string, string>).toString()}`}><Download className="h-4 w-4" /> Export</Link></Button>
          <ProposalQuickAdd members={members.map((member) => ({ id: member.id, name: member.name, email: member.email }))} />
        </div>
      </div>
      {param(params, "error") ? <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">{param(params, "error")}</div> : null}

      <Card>
        <CardContent className="pt-4">
          <form className="grid gap-2 md:grid-cols-6">
            <Input name="member" placeholder="member email" defaultValue={param(params, "member")} list="member-list" />
            <Input name="platform" placeholder="platform" defaultValue={param(params, "platform")} list="platform-list" />
            <Input name="country" placeholder="country" defaultValue={param(params, "country")} list="country-list" />
            <Input name="category" placeholder="category" defaultValue={param(params, "category")} />
            <select name="outcome" defaultValue={param(params, "outcome") ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="">Any outcome</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
              <option value="open">Open</option>
            </select>
            <Button type="submit" variant="secondary">Filter</Button>
            <datalist id="member-list">{members.map((member) => <option key={member.id} value={member.email} />)}</datalist>
            <datalist id="platform-list">{platforms.map((platform) => <option key={platform.id} value={platform.name} />)}</datalist>
            <datalist id="country-list">{countries.map((country) => <option key={country.countryName} value={country.countryName} />)}</datalist>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-4">
        <Kpi label="Chat receive rate" value={formatRate(metrics.replied.numerator, metrics.replied.denominator)} muted={metrics.sent < 15} />
        <Kpi label="Win rate" value={formatRate(metrics.won.numerator, metrics.won.denominator)} muted={metrics.sent < 15} />
        <Kpi label="Pipeline value" value={formatMoney(metrics.pipelineValue)} />
        <Kpi label="Earnings/connect" value={metrics.earningsPerConnect === null ? "$0" : formatMoney(metrics.earningsPerConnect)} />
      </div>

      <div className="hidden overflow-hidden rounded-lg border bg-card lg:block">
        <Table>
          <THead>
            <TR>
              <TH>Sent</TH>
              <TH>Job</TH>
              <TH>Member</TH>
              <TH>Client</TH>
              <TH>Bid</TH>
              <TH>Funnel</TH>
              <TH>Outcome</TH>
            </TR>
          </THead>
          <TBody>
            {proposals.map((proposal) => (
              <TR key={proposal.id}>
                <TD>{proposal.sentAt.toLocaleDateString()}</TD>
                <TD>
                  <details>
                    <summary className="cursor-pointer font-medium">{proposal.job.title}</summary>
                    <div className="mt-2 grid gap-2 text-xs text-muted-foreground">
                      <span>{proposal.job.platform.name} · {proposal.job.category} · {budgetBand(proposal.job.budgetMinUsd, proposal.job.budgetMaxUsd)}</span>
                      <span>{safeJsonArray(proposal.job.skills).join(", ")}</span>
                      <span>{proposal.job.url}</span>
                      {proposal.coverLetterText ? <p className="rounded-md bg-muted p-2 text-foreground">{proposal.coverLetterText}</p> : null}
                    </div>
                  </details>
                </TD>
                <TD>{proposal.teamMember.name}</TD>
                <TD>{proposal.job.client?.countryName ?? "Unknown"}</TD>
                <TD>{formatMoney(proposal.bidAmountUsd)} <span className="text-xs text-muted-foreground">{proposal.bidType.toLowerCase()}</span></TD>
                <TD>
                  <StageButtons
                    proposalId={proposal.id}
                    values={{
                      viewedAt: proposal.viewedAt,
                      repliedAt: proposal.repliedAt,
                      interviewAt: proposal.interviewAt,
                      offerAt: proposal.offerAt,
                      wonAt: proposal.wonAt,
                      lostAt: proposal.lostAt
                    }}
                  />
                </TD>
                <TD>
                  {proposal.wonAt ? <Badge className="border-primary text-primary">Won</Badge> : proposal.lostAt ? <Badge className="border-destructive text-destructive">Lost</Badge> : isStaleProposal(proposal) ? <Badge className="gap-1 text-amber-500"><AlertTriangle className="h-3 w-3" /> Stale</Badge> : <Badge>Open</Badge>}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>

      <div className="grid gap-3 lg:hidden">
        {proposals.map((proposal) => (
          <Card key={proposal.id}>
            <CardHeader>
              <CardTitle>{proposal.job.title}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="text-sm text-muted-foreground">{proposal.teamMember.name} · {proposal.job.platform.name} · {formatMoney(proposal.bidAmountUsd)}</div>
              <StageButtons
                proposalId={proposal.id}
                values={{
                  viewedAt: proposal.viewedAt,
                  repliedAt: proposal.repliedAt,
                  interviewAt: proposal.interviewAt,
                  offerAt: proposal.offerAt,
                  wonAt: proposal.wonAt,
                  lostAt: proposal.lostAt
                }}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Kpi({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <Card className={muted ? "opacity-60" : ""}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {label}
          {muted ? <Badge>low sample</Badge> : null}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-2xl font-semibold">{value}</CardContent>
    </Card>
  );
}
