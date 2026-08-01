"use server";

import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { teamMemberSchema } from "@/lib/validation";

export async function createTeamMemberAction(formData: FormData) {
  const input = teamMemberSchema.parse({
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
    primarySkills: formData.get("primarySkills"),
    hourlyRate: formData.get("hourlyRate") || undefined,
    joinedAt: formData.get("joinedAt"),
    notes: formData.get("notes") ?? undefined
  });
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
  if (!name) throw new Error("Platform name is required.");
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
  if (!name || !body) throw new Error("Template name and body are required.");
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
