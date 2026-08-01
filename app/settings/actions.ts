"use server";

import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { teamMemberSchema } from "@/lib/validation";

function settingsError(message: string): never {
  redirect(`/settings?error=${encodeURIComponent(message)}`);
}

function requiredId(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) settingsError("Missing record id.");
  return id;
}

export async function createTeamMemberAction(formData: FormData) {
  const result = teamMemberSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
    primarySkills: formData.get("primarySkills"),
    hourlyRate: formData.get("hourlyRate") || undefined,
    joinedAt: formData.get("joinedAt"),
    notes: formData.get("notes") ?? undefined
  });
  if (!result.success) {
    settingsError(result.error.issues.map((issue) => issue.message).join(" "));
  }
  const input = result.data;
  await prisma.teamMember.create({
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      primarySkills: JSON.stringify(input.primarySkills),
      hourlyRate: input.hourlyRate ? Math.round(input.hourlyRate * 100) : null,
      joinedAt: input.joinedAt,
      notes: input.notes
    }
  });
  revalidatePath("/settings");
}

export async function createPlatformAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) settingsError("Platform name is required.");
  if (name.toLowerCase() !== "freelancer.com") {
    settingsError("This workspace is configured for Freelancer.com only.");
  }
  await prisma.platform.upsert({
    where: { name },
    update: {
      baseUrl: String(formData.get("baseUrl") ?? "") || null,
      usesConnects: formData.get("usesConnects") === "on",
      connectCostUsd: formData.get("connectCostUsd") ? Math.round(Number(formData.get("connectCostUsd")) * 100) : null
    },
    create: {
      name,
      baseUrl: String(formData.get("baseUrl") ?? "") || null,
      usesConnects: formData.get("usesConnects") === "on",
      connectCostUsd: formData.get("connectCostUsd") ? Math.round(Number(formData.get("connectCostUsd")) * 100) : null
    }
  });
  revalidatePath("/settings");
}

export async function createTemplateAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!name || !body) settingsError("Template name and body are required.");
  await prisma.coverLetterTemplate.create({
    data: {
      name,
      body,
      isArchived: false,
      teamMemberId: String(formData.get("teamMemberId") ?? "") || null
    }
  });
  revalidatePath("/settings");
}

export async function deleteTeamMemberAction(formData: FormData) {
  const id = requiredId(formData);
  await prisma.$transaction(async (tx) => {
    const proposals = await tx.proposal.findMany({
      where: { teamMemberId: id },
      select: { id: true }
    });
    const proposalIds = proposals.map((proposal) => proposal.id);
    if (proposalIds.length > 0) {
      await tx.contract.deleteMany({ where: { proposalId: { in: proposalIds } } });
      await tx.proposal.deleteMany({ where: { id: { in: proposalIds } } });
    }
    await tx.coverLetterTemplate.updateMany({
      where: { teamMemberId: id },
      data: { teamMemberId: null }
    });
    await tx.teamMember.delete({ where: { id } });
  });
  revalidatePath("/settings");
}

export async function deletePlatformAction(formData: FormData) {
  const id = requiredId(formData);
  await prisma.$transaction(async (tx) => {
    const jobs = await tx.job.findMany({
      where: { platformId: id },
      select: { id: true }
    });
    const jobIds = jobs.map((job) => job.id);
    if (jobIds.length > 0) {
      const proposals = await tx.proposal.findMany({
        where: { jobId: { in: jobIds } },
        select: { id: true }
      });
      const proposalIds = proposals.map((proposal) => proposal.id);
      if (proposalIds.length > 0) {
        await tx.contract.deleteMany({ where: { proposalId: { in: proposalIds } } });
        await tx.proposal.deleteMany({ where: { id: { in: proposalIds } } });
      }
      await tx.job.deleteMany({ where: { id: { in: jobIds } } });
    }
    await tx.client.deleteMany({ where: { platformId: id } });
    await tx.platform.delete({ where: { id } });
  });
  revalidatePath("/settings");
}

export async function deleteTemplateAction(formData: FormData) {
  const id = requiredId(formData);
  const proposalCount = await prisma.proposal.count({ where: { coverLetterTemplateId: id } });
  if (proposalCount > 0) {
    await prisma.coverLetterTemplate.update({ where: { id }, data: { isArchived: true } });
  } else {
    await prisma.coverLetterTemplate.delete({ where: { id } });
  }
  revalidatePath("/settings");
}

export async function backupDatabaseAction() {
  const source = join(process.cwd(), "data", "app.db");
  const target = join(process.cwd(), "data", `backup-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
  await prisma.activityLog.create({
    data: {
      entity: "Database",
      entityId: "app.db",
      action: "backup",
      payload: JSON.stringify({ target }),
      at: new Date()
    }
  });
  revalidatePath("/settings");
}
