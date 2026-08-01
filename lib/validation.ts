import { z } from "zod";

const optionalDate = z.preprocess((value) => {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed;
}, z.date().nullable());

export const teamMemberSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(["BIDDER", "DEVELOPER", "DESIGNER", "MANAGER", "HYBRID"]),
  primarySkills: z.string().transform((value) => value.split(",").map((skill) => skill.trim()).filter(Boolean)),
  hourlyRate: z.coerce.number().int().nonnegative().optional(),
  joinedAt: z.coerce.date(),
  notes: z.string().optional()
});

export const proposalQuickAddSchema = z.object({
  jobUrl: z.string().url(),
  title: z.string().min(3),
  category: z.string().min(2),
  skills: z.string().min(1),
  budgetType: z.enum(["FIXED", "HOURLY", "UNKNOWN"]),
  budgetMin: z.coerce.number().nonnegative().optional(),
  budgetMax: z.coerce.number().nonnegative().optional(),
  experienceLevel: z.enum(["ENTRY", "INTERMEDIATE", "EXPERT"]),
  memberEmail: z.string().email(),
  bidAmount: z.coerce.number().positive(),
  bidType: z.enum(["FIXED", "HOURLY"]),
  connectsSpent: z.coerce.number().int().nonnegative().optional(),
  sentAt: z.coerce.date(),
  coverLetterText: z.string().optional()
});

export const funnelStageSchema = z.object({
  proposalId: z.string().min(1),
  stage: z.enum(["viewedAt", "repliedAt", "interviewAt", "offerAt", "wonAt", "lostAt"])
});

export const timestampOrderSchema = z.object({
  sentAt: z.date(),
  viewedAt: z.date().nullable().optional(),
  repliedAt: z.date().nullable().optional(),
  interviewAt: z.date().nullable().optional(),
  offerAt: z.date().nullable().optional(),
  wonAt: z.date().nullable().optional(),
  lostAt: z.date().nullable().optional()
}).superRefine((value, ctx) => {
  if (value.wonAt && value.lostAt) {
    ctx.addIssue({ code: "custom", path: ["lostAt"], message: "wonAt and lostAt are mutually exclusive." });
  }
  const ordered = [
    ["viewedAt", value.viewedAt],
    ["repliedAt", value.repliedAt],
    ["interviewAt", value.interviewAt],
    ["offerAt", value.offerAt],
    ["wonAt", value.wonAt],
    ["lostAt", value.lostAt]
  ] as const;
  let previous = value.sentAt;
  for (const [field, date] of ordered) {
    if (!date) continue;
    if (date.getTime() < previous.getTime()) {
      ctx.addIssue({ code: "custom", path: [field], message: `${field} must be after the previous funnel timestamp.` });
    }
    previous = date;
  }
});

export const csvImportRequestSchema = z.object({
  csv: z.string().min(1),
  confirm: z.boolean().default(false)
});

export type ProposalQuickAddInput = z.infer<typeof proposalQuickAddSchema>;
