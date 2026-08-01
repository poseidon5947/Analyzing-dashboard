"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { funnelStageSchema, proposalQuickAddSchema } from "@/lib/validation";
import { toCents } from "@/lib/utils";

function detectPlatformName(url: string) {
  const hostname = new URL(url).hostname.replace(/^www\./, "");
  if (hostname.includes("upwork")) return "Upwork";
  if (hostname.includes("freelancer")) return "Freelancer.com";
  if (hostname.includes("fiverr")) return "Fiverr";
  if (hostname.includes("toptal")) return "Toptal";
  if (hostname.includes("peopleperhour")) return "PeoplePerHour";
  if (hostname.includes("linkedin")) return "LinkedIn";
  return "Direct/Referral";
}

export async function createQuickProposalAction(formData: FormData) {
  const input = proposalQuickAddSchema.parse({
    jobUrl: formData.get("jobUrl"),
    title: formData.get("title"),
    category: formData.get("category"),
    skills: formData.get("skills"),
    budgetType: formData.get("budgetType"),
    budgetMin: formData.get("budgetMin") || undefined,
    budgetMax: formData.get("budgetMax") || undefined,
    experienceLevel: formData.get("experienceLevel"),
    memberEmail: formData.get("memberEmail"),
    bidAmount: formData.get("bidAmount"),
    bidType: formData.get("bidType"),
    connectsSpent: formData.get("connectsSpent") || undefined,
    sentAt: formData.get("sentAt"),
    coverLetterText: formData.get("coverLetterText") ?? undefined
  });
  const existingJob = await prisma.job.findUnique({ where: { url: input.jobUrl } });
  if (existingJob) {
    redirect(`/proposals?job=${encodeURIComponent(input.jobUrl)}`);
  }
  const platformName = detectPlatformName(input.jobUrl);
  const platform = await prisma.platform.upsert({
    where: { name: platformName },
    update: {},
    create: {
      name: platformName,
      baseUrl: platformName === "Direct/Referral" ? null : new URL(input.jobUrl).origin,
      usesConnects: platformName === "Upwork" || platformName === "Freelancer.com" || platformName === "PeoplePerHour",
      connectCostUsd: platformName === "Upwork" ? 15 : null
    }
  });
  const member = await prisma.teamMember.findUnique({ where: { email: input.memberEmail } });
  if (!member) throw new Error("No team member exists with that email.");

  const job = await prisma.job.create({
    data: {
      url: input.jobUrl,
      title: input.title,
      platformId: platform.id,
      category: input.category,
      skills: JSON.stringify(input.skills.split(",").map((skill) => skill.trim()).filter(Boolean)),
      budgetType: input.budgetType,
      budgetMinUsd: toCents(input.budgetMin) ?? null,
      budgetMaxUsd: toCents(input.budgetMax) ?? null,
      experienceLevel: input.experienceLevel,
      isHidden: false
    }
  });
  const proposal = await prisma.proposal.create({
    data: {
      jobId: job.id,
      teamMemberId: member.id,
      bidAmountUsd: toCents(input.bidAmount) ?? 0,
      bidType: input.bidType,
      connectsSpent: input.connectsSpent ?? null,
      coverLetterText: input.coverLetterText,
      isBoosted: false,
      sentAt: input.sentAt
    }
  });
  await prisma.activityLog.create({
    data: {
      entity: "Proposal",
      entityId: proposal.id,
      action: "created",
      payload: JSON.stringify({ source: "quick-add", jobUrl: input.jobUrl }),
      at: new Date()
    }
  });
  revalidatePath("/proposals");
  redirect(`/proposals?job=${encodeURIComponent(input.jobUrl)}`);
}

export async function stampStageAction(formData: FormData) {
  const input = funnelStageSchema.parse({
    proposalId: formData.get("proposalId"),
    stage: formData.get("stage")
  });
  const proposal = await prisma.proposal.findUnique({ where: { id: input.proposalId } });
  if (!proposal) throw new Error("Proposal not found.");
  if (input.stage === "wonAt" && proposal.lostAt) throw new Error("Clear lostAt before marking this won.");
  if (input.stage === "lostAt" && proposal.wonAt) throw new Error("Clear wonAt before marking this lost.");

  await prisma.proposal.update({
    where: { id: input.proposalId },
    data: { [input.stage]: new Date() }
  });
  await prisma.activityLog.create({
    data: {
      entity: "Proposal",
      entityId: input.proposalId,
      action: `stamped.${input.stage}`,
      payload: JSON.stringify({}),
      at: new Date()
    }
  });
  revalidatePath("/proposals");
}

export async function undoStageAction(formData: FormData) {
  const input = funnelStageSchema.parse({
    proposalId: formData.get("proposalId"),
    stage: formData.get("stage")
  });
  await prisma.proposal.update({
    where: { id: input.proposalId },
    data: { [input.stage]: null }
  });
  await prisma.activityLog.create({
    data: {
      entity: "Proposal",
      entityId: input.proposalId,
      action: `cleared.${input.stage}`,
      payload: JSON.stringify({}),
      at: new Date()
    }
  });
  revalidatePath("/proposals");
}
