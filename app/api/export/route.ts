import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { prisma } from "@/lib/db";

function csvCell(value: string | number | null | undefined) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  if (!(await isAuthenticated())) return new NextResponse("Unauthorized", { status: 401 });
  const url = new URL(request.url);
  const proposals = await prisma.proposal.findMany({
    where: {
      ...(url.searchParams.get("member") ? { teamMember: { email: url.searchParams.get("member") ?? "" } } : {}),
      ...(url.searchParams.get("outcome") === "won" ? { wonAt: { not: null } } : {}),
      ...(url.searchParams.get("outcome") === "lost" ? { lostAt: { not: null } } : {})
    },
    include: {
      teamMember: true,
      coverLetterTemplate: true,
      contract: true,
      job: { include: { platform: true, client: true } }
    },
    orderBy: { sentAt: "desc" }
  });
  const headers = [
    "job_url", "job_title", "platform", "category", "skills", "budget_type", "budget_min", "budget_max",
    "experience_level", "proposal_count_at_bid", "client_name", "client_country", "member_email",
    "bid_amount", "bid_type", "connects_spent", "template_name", "sent_at", "viewed_at", "replied_at",
    "interview_at", "offer_at", "won_at", "lost_at", "lost_reason", "contract_total_earned", "notes"
  ];
  const lines = [
    headers.join(","),
    ...proposals.map((proposal) => [
      proposal.job.url,
      proposal.job.title,
      proposal.job.platform.name,
      proposal.job.category,
      proposal.job.skills,
      proposal.job.budgetType,
      proposal.job.budgetMinUsd ? proposal.job.budgetMinUsd / 100 : "",
      proposal.job.budgetMaxUsd ? proposal.job.budgetMaxUsd / 100 : "",
      proposal.job.experienceLevel,
      proposal.job.proposalCountAtBid,
      proposal.job.client?.name,
      proposal.job.client?.country,
      proposal.teamMember.email,
      proposal.bidAmountUsd / 100,
      proposal.bidType,
      proposal.connectsSpent,
      proposal.coverLetterTemplate?.name,
      proposal.sentAt.toISOString(),
      proposal.viewedAt?.toISOString(),
      proposal.repliedAt?.toISOString(),
      proposal.interviewAt?.toISOString(),
      proposal.offerAt?.toISOString(),
      proposal.wonAt?.toISOString(),
      proposal.lostAt?.toISOString(),
      proposal.lostReason,
      proposal.contract ? proposal.contract.totalEarnedUsd / 100 : "",
      proposal.outcomeNotes
    ].map(csvCell).join(","))
  ];
  return new NextResponse(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=proposals-export.csv"
    }
  });
}
