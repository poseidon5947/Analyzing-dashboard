import { ArrowRight, Lightbulb } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateInsights, type InsightProposal } from "@/lib/insights";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  await requireAuth();
  const proposals = await prisma.proposal.findMany({
    include: {
      contract: true,
      coverLetterTemplate: true,
      job: { include: { platform: true, client: true } }
    }
  });
  const input: InsightProposal[] = proposals.map((proposal) => ({
    ...proposal,
    coverLetterTemplateName: proposal.coverLetterTemplate?.name ?? null
  }));
  const insights = generateInsights(input);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Automated Findings</h1>
        <p className="text-sm text-muted-foreground">Rule-based cards only appear with enough sample size and meaningful lift or drop.</p>
      </div>
      {insights.length === 0 ? (
        <Card><CardContent className="pt-4 text-sm text-muted-foreground">Import or seed more proposals to reach the 15-proposal threshold for segment insights.</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {insights.map((insight) => (
            <Card key={insight.id} className={insight.severity === "negative" ? "border-destructive/50" : insight.severity === "positive" ? "border-primary/50" : ""}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  {insight.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <p className="text-sm text-muted-foreground">{insight.body}</p>
                <div className="flex items-center justify-between">
                  <Badge>n={insight.sampleSize}</Badge>
                  <Button asChild size="sm" variant="outline">
                    <Link href={insight.href}>Open filter <ArrowRight className="h-4 w-4" /></Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
