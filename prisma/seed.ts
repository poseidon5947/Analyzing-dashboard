import { PrismaClient, type BidType, type BudgetType, type ExperienceLevel, type InternalTier, type TeamRole } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const prisma = new PrismaClient();

type Country = { code: string; name: string; timezone: string };
type SeedPlatform = { name: string; baseUrl?: string; usesConnects: boolean; connectCostUsd?: number };

const dbPath = join(process.cwd(), "prisma", "..", "data", "app.db");
mkdirSync(dirname(dbPath), { recursive: true });

function rng(seed = 42) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

const random = rng(20260801);

function pick<T>(items: readonly T[]) {
  return items[Math.floor(random() * items.length)];
}

function chance(probability: number) {
  return random() < probability;
}

function daysAgo(days: number) {
  return new Date(Date.UTC(2026, 7, 1 - days, Math.floor(random() * 12) + 8));
}

function hoursAfter(date: Date, minHours: number, maxHours: number) {
  const hours = minHours + Math.floor(random() * (maxHours - minHours + 1));
  return new Date(date.getTime() + hours * 3_600_000);
}

function cents(min: number, max: number) {
  return Math.round((min + random() * (max - min)) * 100);
}

const countries: Country[] = [
  { code: "US", name: "United States", timezone: "America/New_York" },
  { code: "AU", name: "Australia", timezone: "Australia/Sydney" },
  { code: "CA", name: "Canada", timezone: "America/Toronto" },
  { code: "GB", name: "United Kingdom", timezone: "Europe/London" },
  { code: "DE", name: "Germany", timezone: "Europe/Berlin" },
  { code: "NL", name: "Netherlands", timezone: "Europe/Amsterdam" },
  { code: "SE", name: "Sweden", timezone: "Europe/Stockholm" },
  { code: "FR", name: "France", timezone: "Europe/Paris" },
  { code: "SG", name: "Singapore", timezone: "Asia/Singapore" },
  { code: "AE", name: "United Arab Emirates", timezone: "Asia/Dubai" },
  { code: "IN", name: "India", timezone: "Asia/Kolkata" },
  { code: "PK", name: "Pakistan", timezone: "Asia/Karachi" },
  { code: "BD", name: "Bangladesh", timezone: "Asia/Dhaka" },
  { code: "PH", name: "Philippines", timezone: "Asia/Manila" },
  { code: "BR", name: "Brazil", timezone: "America/Sao_Paulo" },
  { code: "MX", name: "Mexico", timezone: "America/Mexico_City" },
  { code: "ZA", name: "South Africa", timezone: "Africa/Johannesburg" },
  { code: "JP", name: "Japan", timezone: "Asia/Tokyo" },
  { code: "KR", name: "South Korea", timezone: "Asia/Seoul" },
  { code: "ES", name: "Spain", timezone: "Europe/Madrid" },
  { code: "IT", name: "Italy", timezone: "Europe/Rome" },
  { code: "NO", name: "Norway", timezone: "Europe/Oslo" },
  { code: "NZ", name: "New Zealand", timezone: "Pacific/Auckland" },
  { code: "IE", name: "Ireland", timezone: "Europe/Dublin" },
  { code: "PL", name: "Poland", timezone: "Europe/Warsaw" }
];

const platformSeeds: SeedPlatform[] = [
  { name: "Upwork", baseUrl: "https://www.upwork.com", usesConnects: true, connectCostUsd: 15 },
  { name: "Freelancer.com", baseUrl: "https://www.freelancer.com", usesConnects: true, connectCostUsd: 10 },
  { name: "Fiverr", baseUrl: "https://www.fiverr.com", usesConnects: false },
  { name: "Toptal", baseUrl: "https://www.toptal.com", usesConnects: false },
  { name: "PeoplePerHour", baseUrl: "https://www.peopleperhour.com", usesConnects: true, connectCostUsd: 8 },
  { name: "LinkedIn", baseUrl: "https://www.linkedin.com", usesConnects: false },
  { name: "Direct/Referral", usesConnects: false }
];

const memberSeeds: Array<{ name: string; email: string; role: TeamRole; skills: string[]; hourlyRate: number }> = [
  { name: "Maya Chen", email: "maya@example.com", role: "BIDDER", skills: ["SaaS", "Discovery", "Upwork"], hourlyRate: 5500 },
  { name: "Noah Patel", email: "noah@example.com", role: "HYBRID", skills: ["Automation", "Backend", "Hourly"], hourlyRate: 7000 },
  { name: "Sofia Garcia", email: "sofia@example.com", role: "DESIGNER", skills: ["UX", "Brand", "Figma"], hourlyRate: 6200 },
  { name: "Liam Novak", email: "liam@example.com", role: "DEVELOPER", skills: ["Next.js", "Prisma", "AI Apps"], hourlyRate: 7600 },
  { name: "Aisha Okafor", email: "aisha@example.com", role: "MANAGER", skills: ["Enterprise", "Sales", "Retainers"], hourlyRate: 9000 },
  { name: "Ethan Brooks", email: "ethan@example.com", role: "BIDDER", skills: ["Fiverr", "Support", "WordPress"], hourlyRate: 4500 }
];

const categories = ["Web Apps", "Automation", "E-commerce", "Data Dashboards", "Mobile Backend", "UX Audit", "AI Workflow"];
const skills = ["Next.js", "React", "Prisma", "Postgres", "Zapier", "Stripe", "Tailwind", "Figma", "Python", "OpenAI API"];
const templates = [
  ["Consultative opener", "Hi {{client}}, I mapped the job to two risks and a first milestone so the kickoff is clean."],
  ["Proof-first short pitch", "Here is the closest relevant result we shipped, plus the first three actions I would take."],
  ["Technical deep dive", "I can help with the architecture, edge cases, and a delivery plan that avoids late surprises."],
  ["Budget-conscious option", "I can keep this lean by sequencing the work into a fixed first milestone."]
] as const;

async function main() {
  await prisma.activityLog.deleteMany();
  await prisma.contract.deleteMany();
  await prisma.proposal.deleteMany();
  await prisma.job.deleteMany();
  await prisma.client.deleteMany();
  await prisma.coverLetterTemplate.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.platform.deleteMany();

  const platforms = await Promise.all(platformSeeds.map((platform) => prisma.platform.create({ data: platform })));
  const members = await Promise.all(memberSeeds.map((member, index) => prisma.teamMember.create({
    data: {
      name: member.name,
      email: member.email,
      role: member.role,
      primarySkills: JSON.stringify(member.skills),
      hourlyRate: member.hourlyRate,
      joinedAt: daysAgo(700 - index * 30),
      notes: `${member.name.split(" ")[0]} specializes in ${member.skills.slice(0, 2).join(" and ")}.`
    }
  })));
  const createdTemplates = await Promise.all(templates.map(([name, body]) => prisma.coverLetterTemplate.create({
    data: { name, body, isArchived: false }
  })));

  const clients = [];
  for (let index = 0; index < 60; index += 1) {
    const country = countries[index % countries.length];
    const platform = pick(platforms);
    const premiumCountry = ["US", "AU", "CA"].includes(country.code);
    const lowHireMarket = ["IN", "PK", "BD"].includes(country.code);
    clients.push(await prisma.client.create({
      data: {
        name: chance(0.72) ? `Client ${index + 1}` : null,
        companyName: chance(0.6) ? `${country.name.split(" ")[0]} Digital ${index + 1}` : null,
        country: country.code,
        countryName: country.name,
        timezone: country.timezone,
        platformId: platform.id,
        platformClientUrl: `${platform.baseUrl ?? "https://direct.example.com"}/client/${index + 1}`,
        jobsPosted: Math.floor(random() * 120),
        hireRate: premiumCountry ? 70 + Math.floor(random() * 25) : lowHireMarket ? 12 + Math.floor(random() * 28) : 35 + Math.floor(random() * 45),
        totalSpentUsd: premiumCountry ? cents(15000, 240000) : cents(250, 60000),
        avgHourlyPaidUsd: premiumCountry ? cents(55, 130) : cents(10, 75),
        openJobs: Math.floor(random() * 8),
        activeHires: Math.floor(random() * 12),
        paymentVerified: premiumCountry || chance(0.65),
        clientRating: 35 + Math.floor(random() * 15),
        reviewCount: Math.floor(random() * 150),
        memberSince: daysAgo(365 + Math.floor(random() * 2200)),
        lastSnapshotAt: daysAgo(Math.floor(random() * 30)),
        internalTier: premiumCountry ? "A" : lowHireMarket ? "C" : pick(["A", "B", "C", "D"] satisfies InternalTier[]),
        internalNotes: lowHireMarket ? "Lower historical conversion; bid selectively." : null
      }
    }));
  }

  const jobs = [];
  for (let index = 0; index < 450; index += 1) {
    const platform = pick(platforms);
    const client = pick(clients);
    const category = pick(categories);
    const budgetType: BudgetType = chance(0.56) ? "FIXED" : chance(0.85) ? "HOURLY" : "UNKNOWN";
    const min = budgetType === "UNKNOWN" ? null : cents(300, 7000);
    const max = min === null ? null : min + cents(250, 12000);
    jobs.push(await prisma.job.create({
      data: {
        url: `${platform.baseUrl ?? "https://direct.example.com"}/jobs/${index + 1}`,
        title: `${category} project ${index + 1}`,
        description: `Seeded ${category.toLowerCase()} opportunity with realistic bidding history.`,
        platformId: platform.id,
        clientId: client.id,
        category,
        skills: JSON.stringify(Array.from(new Set([pick(skills), pick(skills), pick(skills)]))),
        budgetType,
        budgetMinUsd: min,
        budgetMaxUsd: max,
        estimatedDurationWeeks: 1 + Math.floor(random() * 16),
        experienceLevel: pick(["ENTRY", "INTERMEDIATE", "EXPERT"] satisfies ExperienceLevel[]),
        postedAt: daysAgo(Math.floor(random() * 540)),
        proposalCountAtBid: Math.floor(random() * 70),
        isHidden: chance(0.04)
      }
    }));
  }

  const usedPairs = new Set<string>();
  let contractCount = 0;
  for (let index = 0; index < 600; index += 1) {
    let job = pick(jobs);
    let member = pick(members);
    let attempts = 0;
    while (usedPairs.has(`${job.id}:${member.id}`) && attempts < 30) {
      job = pick(jobs);
      member = pick(members);
      attempts += 1;
    }
    if (usedPairs.has(`${job.id}:${member.id}`)) continue;
    usedPairs.add(`${job.id}:${member.id}`);

    const client = clients.find((candidate) => candidate.id === job.clientId);
    const countryBoost = client && ["US", "AU", "CA"].includes(client.country) ? 0.04 : 0;
    const lowHirePenalty = client && (client.hireRate ?? 100) < 35 ? -0.04 : 0;
    const noahHourlyBoost = member.email === "noah@example.com" && job.budgetType === "HOURLY" ? 0.05 : 0;
    const template = pick(createdTemplates);
    const templateBoost = template.name === "Proof-first short pitch" ? 0.05 : 0;
    const sentAt = daysAgo(Math.floor(random() * 540));
    const viewedAt = chance(0.55 + templateBoost / 2) ? hoursAfter(sentAt, 1, 72) : null;
    const repliedAt = viewedAt && chance(0.51 + templateBoost + countryBoost + lowHirePenalty) ? hoursAfter(viewedAt, 2, 96) : null;
    const interviewAt = repliedAt && chance(0.54 + noahHourlyBoost) ? hoursAfter(repliedAt, 12, 144) : null;
    const offerAt = interviewAt && chance(0.6 + countryBoost + noahHourlyBoost) ? hoursAfter(interviewAt, 24, 192) : null;
    const wonAt = offerAt && chance(0.78 + countryBoost + noahHourlyBoost + lowHirePenalty) ? hoursAfter(offerAt, 24, 168) : null;
    const lostAt = !wonAt && chance(0.58) ? hoursAfter(sentAt, 48, 720) : null;
    const bidAmountUsd = job.budgetMinUsd && job.budgetMaxUsd
      ? Math.round((job.budgetMinUsd + (job.budgetMaxUsd - job.budgetMinUsd) * (0.35 + random() * 0.8)) / 100) * 100
      : cents(500, 9000);

    const proposal = await prisma.proposal.create({
      data: {
        jobId: job.id,
        teamMemberId: member.id,
        bidAmountUsd,
        bidType: job.budgetType === "HOURLY" ? "HOURLY" : "FIXED",
        connectsSpent: job.platformId === platforms[0].id || job.platformId === platforms[1].id ? 4 + Math.floor(random() * 14) : 0,
        coverLetterTemplateId: template.id,
        coverLetterText: template.body,
        isBoosted: chance(0.18),
        sentAt,
        viewedAt,
        repliedAt,
        interviewAt,
        offerAt,
        wonAt,
        lostAt,
        lostReason: lostAt ? pick(["NO_RESPONSE", "PRICE", "TIMELINE", "CLIENT_CANCELLED", "HIRED_OTHER", "OTHER"]) : null,
        outcomeNotes: wonAt ? "Won after a clear next-step proposal." : null
      }
    });

    if (wonAt) {
      contractCount += 1;
      await prisma.contract.create({
        data: {
          proposalId: proposal.id,
          title: `${job.title} contract`,
          startedAt: wonAt,
          endedAt: chance(0.65) ? hoursAfter(wonAt, 120, 1600) : null,
          status: chance(0.72) ? "COMPLETED" : "ACTIVE",
          agreedRateUsd: proposal.bidAmountUsd,
          rateType: proposal.bidType as BidType,
          hoursLogged: proposal.bidType === "HOURLY" ? 5 + Math.floor(random() * 160) : null,
          totalEarnedUsd: Math.round(proposal.bidAmountUsd * (0.75 + random() * 0.75)),
          platformFeeUsd: Math.round(proposal.bidAmountUsd * 0.1),
          clientFeedbackScore: 38 + Math.floor(random() * 12),
          clientFeedbackText: chance(0.6) ? "Clear communication and reliable delivery." : null,
          ourFeedbackScore: 4 + Math.floor(random() * 2),
          repeatClient: chance(0.25)
        }
      });
    }
  }

  if (contractCount < 45) {
    const topUp = await prisma.proposal.findMany({
      where: { wonAt: null, lostAt: null },
      include: { job: true },
      orderBy: { sentAt: "asc" },
      take: 45 - contractCount
    });
    for (const proposal of topUp) {
      const wonAt = hoursAfter(proposal.sentAt, 96, 360);
      await prisma.proposal.update({
        where: { id: proposal.id },
        data: {
          viewedAt: proposal.viewedAt ?? hoursAfter(proposal.sentAt, 1, 48),
          repliedAt: proposal.repliedAt ?? hoursAfter(proposal.sentAt, 12, 96),
          interviewAt: proposal.interviewAt ?? hoursAfter(proposal.sentAt, 48, 144),
          offerAt: proposal.offerAt ?? hoursAfter(proposal.sentAt, 72, 220),
          wonAt
        }
      });
      await prisma.contract.create({
        data: {
          proposalId: proposal.id,
          title: `${proposal.job.title} contract`,
          startedAt: wonAt,
          status: "COMPLETED",
          agreedRateUsd: proposal.bidAmountUsd,
          rateType: proposal.bidType,
          hoursLogged: proposal.bidType === "HOURLY" ? 10 + Math.floor(random() * 120) : null,
          totalEarnedUsd: Math.round(proposal.bidAmountUsd * (0.85 + random() * 0.65)),
          platformFeeUsd: Math.round(proposal.bidAmountUsd * 0.1),
          clientFeedbackScore: 40 + Math.floor(random() * 10),
          ourFeedbackScore: 4 + Math.floor(random() * 2),
          repeatClient: chance(0.25)
        }
      });
      contractCount += 1;
    }
  }

  await prisma.activityLog.createMany({
    data: [
      { entity: "Seed", entityId: "database", action: "seeded", payload: JSON.stringify({ members: members.length, clients: clients.length, jobs: jobs.length, contractCount }), at: new Date() },
      { entity: "Insight", entityId: "patterns", action: "planted", payload: JSON.stringify({ countries: ["US", "AU", "CA"], template: "Proof-first short pitch", member: "Noah Patel" }), at: new Date() }
    ]
  });

  console.log(`Seeded ${members.length} members, ${platforms.length} platforms, ${clients.length} clients, ${jobs.length} jobs, ${usedPairs.size} proposals, ${contractCount} contracts.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
