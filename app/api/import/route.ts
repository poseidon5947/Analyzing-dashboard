import { NextResponse } from "next/server";
import Papa from "papaparse";
import { isAuthenticated } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { csvImportRequestSchema } from "@/lib/validation";
import { parseDateInput, toCents } from "@/lib/utils";

type CsvRow = Record<string, string | undefined>;
type PreviewRow = { row: number; action: "create" | "update" | "reject"; errors: string[] };

const budgetTypes = ["FIXED", "HOURLY", "UNKNOWN"] as const;
const bidTypes = ["FIXED", "HOURLY"] as const;
const experienceLevels = ["ENTRY", "INTERMEDIATE", "EXPERT"] as const;
const lostReasons = ["NO_RESPONSE", "PRICE", "TIMELINE", "SKILL_MISMATCH", "CLIENT_CANCELLED", "HIRED_OTHER", "WE_DECLINED", "OTHER"] as const;

function normalizeEnum<T extends readonly string[]>(value: string | undefined, allowed: T, fallback: T[number]) {
  const normalized = (value ?? "").trim().toUpperCase().replace(/[\s-]/g, "_");
  return allowed.includes(normalized) ? normalized as T[number] : fallback;
}

function required(row: CsvRow, key: string) {
  return (row[key] ?? "").trim();
}

async function previewRows(rows: CsvRow[]) {
  const preview: PreviewRow[] = [];
  for (const [index, row] of rows.entries()) {
    const errors: string[] = [];
    const jobUrl = required(row, "job_url");
    const memberEmail = required(row, "member_email");
    if (!jobUrl) errors.push("job_url is required");
    if (!required(row, "job_title")) errors.push("job_title is required");
    if (!required(row, "platform")) errors.push("platform is required");
    if (required(row, "platform").toLowerCase() !== "freelancer.com") errors.push("Only Freelancer.com rows are supported");
    if (!memberEmail) errors.push("member_email is required");
    if (!required(row, "bid_amount")) errors.push("bid_amount is required");
    if (!parseDateInput(row.sent_at)) errors.push("sent_at is required and must be a date");
    const member = memberEmail ? await prisma.teamMember.findUnique({ where: { email: memberEmail } }) : null;
    if (memberEmail && !member) errors.push(`member_email not found: ${memberEmail}`);
    const existingJob = jobUrl ? await prisma.job.findUnique({ where: { url: jobUrl } }) : null;
    preview.push({ row: index + 2, action: errors.length ? "reject" : existingJob ? "update" : "create", errors });
  }
  return preview;
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) return NextResponse.json({ ok: false, preview: [], error: "Unauthorized" }, { status: 401 });
  const body = csvImportRequestSchema.parse(await request.json());
  const parsed = Papa.parse<CsvRow>(body.csv, { header: true, skipEmptyLines: true });
  const rows = parsed.data;
  const preview = await previewRows(rows);
  if (!body.confirm || preview.some((row) => row.action === "reject")) {
    return NextResponse.json({ ok: !preview.some((row) => row.action === "reject"), preview, committed: false });
  }

  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const platformName = "Freelancer.com";
      const platform = await tx.platform.upsert({
        where: { name: platformName },
        update: {},
        create: { name: platformName, usesConnects: ["Upwork", "Freelancer.com", "PeoplePerHour"].includes(platformName) }
      });
      const country = required(row, "client_country") || "US";
      const clientName = required(row, "client_name") || null;
      const existingClient = await tx.client.findFirst({
        where: { platformId: platform.id, name: clientName, country }
      });
      const clientData = {
        name: clientName,
        country,
        countryName: country,
        platformId: platform.id,
        jobsPosted: row.client_jobs_posted ? Number(row.client_jobs_posted) : null,
        hireRate: row.client_hire_rate ? Number(row.client_hire_rate) : null,
        totalSpentUsd: toCents(row.client_total_spent),
        paymentVerified: row.client_payment_verified ? row.client_payment_verified.toLowerCase() === "true" : null,
        clientRating: row.client_rating ? Math.round(Number(row.client_rating) * 10) : null,
        memberSince: parseDateInput(row.client_member_since),
        lastSnapshotAt: new Date(),
        internalTier: "B" as const
      };
      const client = existingClient
        ? await tx.client.update({ where: { id: existingClient.id }, data: clientData })
        : await tx.client.create({ data: clientData });
      const job = await tx.job.upsert({
        where: { url: required(row, "job_url") },
        update: {
          title: required(row, "job_title"),
          platformId: platform.id,
          clientId: client.id,
          category: required(row, "category") || "Uncategorized",
          skills: JSON.stringify((row.skills ?? "").split(",").map((skill) => skill.trim()).filter(Boolean)),
          budgetType: normalizeEnum(row.budget_type, budgetTypes, "UNKNOWN"),
          budgetMinUsd: toCents(row.budget_min),
          budgetMaxUsd: toCents(row.budget_max),
          experienceLevel: normalizeEnum(row.experience_level, experienceLevels, "INTERMEDIATE"),
          postedAt: parseDateInput(row.posted_at),
          proposalCountAtBid: row.proposal_count_at_bid ? Number(row.proposal_count_at_bid) : null
        },
        create: {
          url: required(row, "job_url"),
          title: required(row, "job_title"),
          platformId: platform.id,
          clientId: client.id,
          category: required(row, "category") || "Uncategorized",
          skills: JSON.stringify((row.skills ?? "").split(",").map((skill) => skill.trim()).filter(Boolean)),
          budgetType: normalizeEnum(row.budget_type, budgetTypes, "UNKNOWN"),
          budgetMinUsd: toCents(row.budget_min),
          budgetMaxUsd: toCents(row.budget_max),
          experienceLevel: normalizeEnum(row.experience_level, experienceLevels, "INTERMEDIATE"),
          postedAt: parseDateInput(row.posted_at),
          proposalCountAtBid: row.proposal_count_at_bid ? Number(row.proposal_count_at_bid) : null,
          isHidden: false
        }
      });
      const member = await tx.teamMember.findUniqueOrThrow({ where: { email: required(row, "member_email") } });
      const templateName = required(row, "template_name");
      const existingTemplate = templateName
        ? await tx.coverLetterTemplate.findFirst({ where: { name: templateName, teamMemberId: null } })
        : null;
      const template = templateName
        ? existingTemplate ?? await tx.coverLetterTemplate.create({ data: { name: templateName, body: "Imported template body", isArchived: false } })
        : null;
      const sentAt = parseDateInput(row.sent_at);
      if (!sentAt) throw new Error("Invalid sent_at during confirmed import.");
      const wonAt = parseDateInput(row.won_at);
      const proposal = await tx.proposal.upsert({
        where: { jobId_teamMemberId: { jobId: job.id, teamMemberId: member.id } },
        update: {
          bidAmountUsd: toCents(row.bid_amount) ?? 0,
          bidType: normalizeEnum(row.bid_type, bidTypes, "FIXED"),
          connectsSpent: row.connects_spent ? Number(row.connects_spent) : null,
          coverLetterTemplateId: template?.id ?? null,
          sentAt,
          viewedAt: parseDateInput(row.viewed_at),
          repliedAt: parseDateInput(row.replied_at),
          interviewAt: parseDateInput(row.interview_at),
          offerAt: parseDateInput(row.offer_at),
          wonAt,
          lostAt: parseDateInput(row.lost_at),
          lostReason: row.lost_reason ? normalizeEnum(row.lost_reason, lostReasons, "OTHER") : null,
          outcomeNotes: row.notes ?? null
        },
        create: {
          jobId: job.id,
          teamMemberId: member.id,
          bidAmountUsd: toCents(row.bid_amount) ?? 0,
          bidType: normalizeEnum(row.bid_type, bidTypes, "FIXED"),
          connectsSpent: row.connects_spent ? Number(row.connects_spent) : null,
          coverLetterTemplateId: template?.id ?? null,
          coverLetterText: null,
          isBoosted: false,
          sentAt,
          viewedAt: parseDateInput(row.viewed_at),
          repliedAt: parseDateInput(row.replied_at),
          interviewAt: parseDateInput(row.interview_at),
          offerAt: parseDateInput(row.offer_at),
          wonAt,
          lostAt: parseDateInput(row.lost_at),
          lostReason: row.lost_reason ? normalizeEnum(row.lost_reason, lostReasons, "OTHER") : null,
          outcomeNotes: row.notes ?? null
        }
      });
      const earned = toCents(row.contract_total_earned);
      if (wonAt && earned !== null) {
        await tx.contract.upsert({
          where: { proposalId: proposal.id },
          update: { totalEarnedUsd: earned },
          create: {
            proposalId: proposal.id,
            title: `${job.title} contract`,
            startedAt: wonAt,
            status: "ACTIVE",
            agreedRateUsd: proposal.bidAmountUsd,
            rateType: proposal.bidType,
            totalEarnedUsd: earned,
            clientFeedbackScore: row.contract_feedback_score ? Math.round(Number(row.contract_feedback_score) * 10) : null,
            repeatClient: false
          }
        });
      }
    }
    await tx.activityLog.create({
      data: {
        entity: "CSV",
        entityId: "import",
        action: "imported",
        payload: JSON.stringify({ rows: rows.length }),
        at: new Date()
      }
    });
  });

  return NextResponse.json({ ok: true, preview, committed: true });
}
