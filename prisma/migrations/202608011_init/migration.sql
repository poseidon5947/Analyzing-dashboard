-- CreateTable
CREATE TABLE "TeamMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "role" TEXT NOT NULL,
    "primarySkills" TEXT NOT NULL,
    "hourlyRate" INTEGER,
    "joinedAt" DATETIME NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Platform" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT,
    "usesConnects" BOOLEAN NOT NULL,
    "connectCostUsd" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT,
    "companyName" TEXT,
    "country" TEXT NOT NULL,
    "countryName" TEXT NOT NULL,
    "timezone" TEXT,
    "platformId" TEXT NOT NULL,
    "platformClientUrl" TEXT,
    "jobsPosted" INTEGER,
    "hireRate" INTEGER,
    "totalSpentUsd" INTEGER,
    "avgHourlyPaidUsd" INTEGER,
    "openJobs" INTEGER,
    "activeHires" INTEGER,
    "paymentVerified" BOOLEAN,
    "clientRating" INTEGER,
    "reviewCount" INTEGER,
    "memberSince" DATETIME,
    "lastSnapshotAt" DATETIME,
    "internalTier" TEXT NOT NULL,
    "internalNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Client_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Job" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "platformId" TEXT NOT NULL,
    "clientId" TEXT,
    "category" TEXT NOT NULL,
    "skills" TEXT NOT NULL,
    "budgetType" TEXT NOT NULL,
    "budgetMinUsd" INTEGER,
    "budgetMaxUsd" INTEGER,
    "estimatedDurationWeeks" INTEGER,
    "experienceLevel" TEXT NOT NULL,
    "postedAt" DATETIME,
    "proposalCountAtBid" INTEGER,
    "isHidden" BOOLEAN NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Job_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Job_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Proposal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "teamMemberId" TEXT NOT NULL,
    "bidAmountUsd" INTEGER NOT NULL,
    "bidType" TEXT NOT NULL,
    "connectsSpent" INTEGER,
    "coverLetterTemplateId" TEXT,
    "coverLetterText" TEXT,
    "isBoosted" BOOLEAN NOT NULL,
    "sentAt" DATETIME NOT NULL,
    "viewedAt" DATETIME,
    "repliedAt" DATETIME,
    "interviewAt" DATETIME,
    "offerAt" DATETIME,
    "wonAt" DATETIME,
    "lostAt" DATETIME,
    "lostReason" TEXT,
    "outcomeNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Proposal_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Proposal_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "TeamMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Proposal_coverLetterTemplateId_fkey" FOREIGN KEY ("coverLetterTemplateId") REFERENCES "CoverLetterTemplate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Contract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "proposalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL,
    "endedAt" DATETIME,
    "status" TEXT NOT NULL,
    "agreedRateUsd" INTEGER NOT NULL,
    "rateType" TEXT NOT NULL,
    "hoursLogged" INTEGER,
    "totalEarnedUsd" INTEGER NOT NULL,
    "platformFeeUsd" INTEGER,
    "clientFeedbackScore" INTEGER,
    "clientFeedbackText" TEXT,
    "ourFeedbackScore" INTEGER,
    "repeatClient" BOOLEAN NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Contract_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CoverLetterTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "teamMemberId" TEXT,
    "isArchived" BOOLEAN NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CoverLetterTemplate_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "TeamMember" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "at" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_email_key" ON "TeamMember"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Platform_name_key" ON "Platform"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Client_platformClientUrl_key" ON "Client"("platformClientUrl");

-- CreateIndex
CREATE INDEX "Client_platformId_country_idx" ON "Client"("platformId", "country");

-- CreateIndex
CREATE INDEX "Client_country_idx" ON "Client"("country");

-- CreateIndex
CREATE UNIQUE INDEX "Job_url_key" ON "Job"("url");

-- CreateIndex
CREATE INDEX "Job_platformId_idx" ON "Job"("platformId");

-- CreateIndex
CREATE INDEX "Job_clientId_idx" ON "Job"("clientId");

-- CreateIndex
CREATE INDEX "Job_category_idx" ON "Job"("category");

-- CreateIndex
CREATE INDEX "Proposal_sentAt_idx" ON "Proposal"("sentAt");

-- CreateIndex
CREATE INDEX "Proposal_teamMemberId_idx" ON "Proposal"("teamMemberId");

-- CreateIndex
CREATE INDEX "Proposal_coverLetterTemplateId_idx" ON "Proposal"("coverLetterTemplateId");

-- CreateIndex
CREATE UNIQUE INDEX "Proposal_jobId_teamMemberId_key" ON "Proposal"("jobId", "teamMemberId");

-- CreateIndex
CREATE UNIQUE INDEX "Contract_proposalId_key" ON "Contract"("proposalId");

-- CreateIndex
CREATE UNIQUE INDEX "CoverLetterTemplate_name_teamMemberId_key" ON "CoverLetterTemplate"("name", "teamMemberId");

-- CreateIndex
CREATE INDEX "ActivityLog_at_idx" ON "ActivityLog"("at");

-- CreateIndex
CREATE INDEX "ActivityLog_entity_entityId_idx" ON "ActivityLog"("entity", "entityId");

