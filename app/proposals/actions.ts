"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { parseFreelancerProjectUrl } from "@/lib/freelancer-url";
import { funnelStageSchema, proposalQuickAddSchema } from "@/lib/validation";
import { toCents } from "@/lib/utils";

function detectPlatformName(url: string) {
  parseFreelancerProjectUrl(url);
  return "Freelancer.com";
}

export async function createQuickProposalAction(formData: FormData) {
  const jobUrl = String(formData.get("jobUrl") ?? "");
  let parsedUrl;
  try {
    parsedUrl = parseFreelancerProjectUrl(jobUrl);
  } catch {
    redirect("/proposals?error=Only%20Freelancer.com%20project%20URLs%20are%20supported.");
  }
  const result = proposalQuickAddSchema.safeParse({
    jobUrl: parsedUrl.canonicalUrl,
    title: formData.get("title") || parsedUrl.title,
    category: formData.get("category") || "Freelancer.com Project",
    skills: formData.get("skills") || "Freelancer.com",
    budgetType: formData.get("budgetType") || "UNKNOWN",
    budgetMin: formData.get("budgetMin") || undefined,
    budgetMax: formData.get("budgetMax") || undefined,
    experienceLevel: formData.get("experienceLevel") || "INTERMEDIATE",
    memberEmail: formData.get("memberEmail"),
    bidAmount: formData.get("bidAmount") || "0",
    bidType: formData.get("bidType") || "FIXED",
    connectsSpent: formData.get("connectsSpent") || "0",
    sentAt: formData.get("sentAt") || new Date(),
    coverLetterText: formData.get("coverLetterText") ?? undefined
  });
  if (!result.success) {
    redirect(`/proposals?error=${encodeURIComponent(result.error.issues.map((issue) => issue.message).join(" "))}`);
  }
  const input = result.data;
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
      baseUrl: "https://www.freelancer.com",
      usesConnects: true,
      connectCostUsd: 10
    }
  });
  const member = await prisma.teamMember.findUnique({ where: { email: input.memberEmail } });
  if (!member) redirect("/proposals?error=Select%20a%20team%20member%20before%20saving%20the%20proposal.");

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
