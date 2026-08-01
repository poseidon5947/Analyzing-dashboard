# Codex Prompt — Freelancer Career Analyzer

Copy everything below the line into Codex as a single prompt.

---

## Role & Goal

You are building a **Freelancer Career Analyzer**: an internal web app for a small
agency/team of freelancers who bid on projects across platforms (Upwork,
Freelancer.com, Fiverr, LinkedIn, direct/referral). The app tracks every job we
bid on, every client we bid to, and every outcome — then turns that history into
actionable analytics: who wins, which clients are worth chasing, which countries
and budget bands convert, and which proposals get replies.

Build the complete, working application. Do not stub features or leave `TODO`s
in shipped code paths.

## Tech Stack (fixed — do not substitute)

- **Next.js 15** (App Router) + **TypeScript** (strict mode)
- **Prisma ORM** with **SQLite** (file: `./data/app.db`) — schema must be
  Postgres-compatible so we can switch the provider later without rewriting models
- **Tailwind CSS** + **shadcn/ui** for components
- **Recharts** for charts
- **Zod** for all input validation (shared between server actions and forms)
- **react-hook-form** for forms
- **Vitest** for unit tests
- Server Actions for mutations; Route Handlers only for CSV import/export

Single-tenant, runs locally or on one small VM. No auth provider — a simple
env-var-gated password (`APP_PASSWORD`) with an httpOnly session cookie is enough.

## Core Domain Concept (read carefully — this is the heart of the app)

Rates are **never stored as columns**. `winRate`, `chatReceiveRate`, etc. are
always **computed from timestamped funnel events**, so any metric can be sliced by
member, client country, budget band, platform, skill, or date range.

Every proposal moves through a funnel. Each stage has its own nullable timestamp
on the `Proposal` record:

```
sentAt → viewedAt → repliedAt → interviewAt → offerAt → wonAt
                                                     ↘ lostAt
```

Derived metrics (implement in `lib/metrics.ts` as pure functions over a
`Proposal[]`, each with unit tests):

| Metric | Formula |
|---|---|
| View rate | `viewedAt != null` / total sent |
| **Chat receive rate** | `repliedAt != null` / total sent |
| Interview rate | `interviewAt != null` / total sent |
| Offer rate | `offerAt != null` / total sent |
| **Win rate** | `wonAt != null` / total sent |
| Reply→Win conversion | won / replied |
| Avg time to first reply | mean(`repliedAt - sentAt`) in hours |
| Avg time to close | mean(`wonAt - sentAt`) in days |
| Cost per win | sum(connectsSpent) / wins |
| Earnings per connect | sum(contract earnings) / sum(connectsSpent) |
| Avg won deal size | mean(contract `totalValue`) where won |
| Pipeline value | sum(bidAmount) where not won and not lost |

A proposal with no terminal timestamp and `sentAt` older than 30 days is treated
as **stale** (counts as a loss in win-rate denominators but is flagged separately
in the UI).

## Data Model (Prisma schema)

Implement exactly these models. Add `createdAt`/`updatedAt` to all.

### TeamMember
`id`, `name`, `email`, `avatarUrl?`, `role` (enum: BIDDER, DEVELOPER, DESIGNER,
MANAGER, HYBRID), `primarySkills` (String[] via JSON), `hourlyRate?`,
`joinedAt`, `isActive` (default true), `notes?`

### Platform
`id`, `name` (unique), `baseUrl?`, `usesConnects` (Boolean), `connectCostUsd?`
Seed with: Upwork, Freelancer.com, Fiverr, Toptal, PeoplePerHour, LinkedIn,
Direct/Referral.

### Client
`id`, `name?` (often unknown), `companyName?`, `country` (ISO-3166 alpha-2),
`countryName`, `timezone?`, `platformId`, `platformClientUrl?` (unique when present)

Platform-reported reputation snapshot (all nullable — we may not know them):
`jobsPosted` (int), `hireRate` (0–100), `totalSpentUsd`, `avgHourlyPaidUsd`,
`openJobs`, `activeHires`, `paymentVerified` (Boolean), `clientRating` (0–5),
`reviewCount`, `memberSince` (Date), `lastSnapshotAt`

Our own assessment: `internalTier` (enum: A, B, C, D, BLACKLIST), `internalNotes?`

### Job
The opportunity/job post we bid on.
`id`, `url` (**unique, required** — this is the canonical dedupe key), `title`,
`description?`, `platformId`, `clientId?`, `category`, `skills` (String[] via JSON),
`budgetType` (enum: FIXED, HOURLY, UNKNOWN), `budgetMinUsd?`, `budgetMaxUsd?`,
`estimatedDurationWeeks?`, `experienceLevel` (enum: ENTRY, INTERMEDIATE, EXPERT),
`postedAt?`, `proposalCountAtBid?` (how many bids existed when we applied),
`isHidden` (Boolean, for spam/closed posts)

### Proposal
The bid a specific member sent on a specific job. **Unique on
(`jobId`, `teamMemberId`)**.
`id`, `jobId`, `teamMemberId`, `bidAmountUsd`, `bidType` (FIXED | HOURLY),
`connectsSpent?`, `coverLetterTemplateId?`, `coverLetterText?`,
`isBoosted` (Boolean),
funnel timestamps: `sentAt` (required), `viewedAt?`, `repliedAt?`,
`interviewAt?`, `offerAt?`, `wonAt?`, `lostAt?`,
`lostReason?` (enum: NO_RESPONSE, PRICE, TIMELINE, SKILL_MISMATCH,
CLIENT_CANCELLED, HIRED_OTHER, WE_DECLINED, OTHER),
`outcomeNotes?`

Enforce with a check/validation: `wonAt` and `lostAt` are mutually exclusive, and
each timestamp must be >= the previous stage's timestamp.

### Contract
Created when a proposal is won. `id`, `proposalId` (unique), `title`,
`startedAt`, `endedAt?`, `status` (ACTIVE, COMPLETED, CANCELLED, DISPUTED),
`agreedRateUsd`, `rateType` (FIXED | HOURLY), `hoursLogged?`,
`totalEarnedUsd`, `platformFeeUsd?`, `clientFeedbackScore?` (0–5),
`clientFeedbackText?`, `ourFeedbackScore?`, `repeatClient` (Boolean)

### CoverLetterTemplate
`id`, `name`, `body`, `teamMemberId?` (null = shared), `isArchived`
Used for A/B analysis: reply rate and win rate per template.

### ActivityLog
`id`, `entity`, `entityId`, `action`, `payload` (JSON), `at` — append-only audit
of every create/update/delete so we can reconstruct history.

## Pages & Features

### 1. `/` — Dashboard
Global date-range picker (Last 7 / 30 / 90 days / YTD / All / custom) that filters
every widget on the page. Persist selection in the URL query string.

- **KPI row** (8 tiles, each with sparkline + delta vs. previous equal-length
  period): Proposals Sent, Chat Receive Rate, Win Rate, Active Contracts,
  Total Earned, Avg Deal Size, Cost per Win, Pipeline Value.
- **Funnel chart**: Sent → Viewed → Replied → Interview → Offer → Won, with
  absolute counts and stage-to-stage conversion %.
- **Trend chart**: proposals sent (bars) vs. win rate & reply rate (lines) over
  time, bucketed by day/week/month based on range length.
- **Team leaderboard table**: member, sent, reply rate, win rate, earned,
  earnings/connect — sortable, with a minimum-sample-size warning icon on any
  member with < 15 proposals in range (rates on tiny samples are noise; say so
  in the tooltip).
- **Recent activity feed** from ActivityLog.

### 2. `/proposals` — the main work surface
- Dense, sortable, filterable table. Filters: member, platform, client country,
  budget band, category, skill, funnel stage, date range, template, won/lost/open.
- Inline funnel-stage advancement: clicking a stage chip stamps the timestamp
  with `now()` (with undo).
- Bulk CSV import (see below) and bulk export of the current filtered view.
- Row expands to show cover letter, client snapshot, and full timeline.
- **Quick-add flow**: paste a job URL → if the URL already exists, open the
  existing job; otherwise open a create form pre-filled with whatever can be
  parsed from the URL (platform detection from the hostname, job ID from path).
  Do **not** scrape the remote site — parse the URL only, and let the user fill
  in the rest.

### 3. `/clients` — Client intelligence
- Table: client, country flag + name, platform, jobs posted, hire rate, total
  spent, payment verified, our bids, our win rate with them, total earned,
  internal tier.
- **Client quality score (0–100)**, computed and explained on hover. Weighted:
  hire rate 30%, payment verified 20%, total spent (log-scaled) 20%, avg hourly
  paid 15%, review count 15%. Show the component breakdown, never just the number.
- Client detail page: full bid history with us, funnel per bid, contracts,
  earnings, feedback, and a notes field.

### 4. `/clients/geography` — Country analytics
- World choropleth (or a ranked bar chart if the map is too heavy) colored by
  win rate, with a metric selector: bids sent, win rate, reply rate, avg budget,
  total earned, avg client hire rate.
- Country table with all of the above, sortable, with sample-size guards.

### 5. `/team/[id]` — Member profile
Personal funnel, trend, best/worst categories, best client countries, template
performance, active contracts, earnings over time, and a
"what's working / what isn't" panel driven by the insight rules below.

### 6. `/insights` — Automated findings
Rule-based (no LLM). Generate ranked, plain-language cards, each showing the
supporting numbers and sample size, and each linking to the filtered
`/proposals` view that produced it. Only emit a card when n >= 15 and the
difference vs. the baseline is at least 1.5x or 10 percentage points.

Rules to implement:
- Segments (country / category / budget band / experience level / platform)
  where win rate significantly beats or trails the overall baseline.
- Best and worst performing cover letter templates by reply rate.
- Day-of-week and hour-of-day send patterns vs. reply rate.
- Client hire-rate bands vs. our win rate (does bidding on low-hire-rate clients
  waste connects?).
- Bid amount relative to posted budget midpoint vs. win rate, in bands
  (under 70%, 70–90%, 90–110%, over 110%).
- Correlation between `proposalCountAtBid` (competition) and win rate.
- Stale proposals that need follow-up or closing out.

### 7. `/settings`
Team member CRUD, platform CRUD, cover letter templates, budget-band thresholds,
stale-proposal threshold (default 30 days), CSV import/export, and a DB backup
(copy the SQLite file) button.

## CSV Import

Route handler at `/api/import`. Accepts a CSV with these headers (extras ignored,
missing optional columns fine):

```
job_url, job_title, platform, category, skills, budget_type, budget_min,
budget_max, experience_level, posted_at, proposal_count_at_bid,
client_name, client_country, client_jobs_posted, client_hire_rate,
client_total_spent, client_payment_verified, client_rating, client_member_since,
member_email, bid_amount, bid_type, connects_spent, template_name,
sent_at, viewed_at, replied_at, interview_at, offer_at, won_at, lost_at,
lost_reason, contract_total_earned, contract_feedback_score, notes
```

Behavior:
- Upsert Client by (`platform`, `client_name`+`country`) or `platformClientUrl`.
- Upsert Job by `job_url`.
- Upsert Proposal by (`job_url`, `member_email`).
- Accept dates as ISO-8601 or `YYYY-MM-DD`; empty string = null.
- **Dry-run first**: return a preview of rows to create / update / reject with
  per-row error messages, and require explicit confirmation before writing.
- Import in a single transaction; roll back entirely on failure.
- Provide `sample-import.csv` in the repo root with 20 realistic rows.

## Seed Data

`prisma/seed.ts` must generate a realistic dataset so every chart is populated on
first run:
- 6 team members, 7 platforms, ~60 clients across ~25 countries
- ~450 jobs and ~600 proposals spread over the last 18 months
- Realistic funnel decay: ~55% viewed, ~28% replied, ~15% interview, ~9% offer,
  ~7% won
- Deliberately plant a few discoverable patterns so `/insights` has real findings
  (e.g. one member notably stronger on hourly contracts; US/AU/CA clients
  converting better than a couple of low-hire-rate markets; one template with a
  clearly better reply rate)
- ~45 contracts with earnings and feedback

## UX Requirements

- **Keyboard-first**: `/` focuses search, `n` opens quick-add proposal,
  `g d`/`g p`/`g c` jump to dashboard/proposals/clients, `?` shows the shortcut sheet.
- Dark mode by default, light mode toggle, persisted to localStorage.
- Every rate displayed as `42.1% (16/38)` — never a bare percentage. The
  denominator is what makes these numbers trustworthy.
- Any metric computed from n < 15 renders muted with a "low sample" badge.
- Empty states explain what to do next and link to CSV import.
- All money in USD, formatted with `Intl.NumberFormat`. Store cents as integers
  to avoid float drift.
- All dates stored UTC, displayed in the browser's local timezone.
- Tables: sticky headers, column sort, URL-persisted filter state, pagination at
  50 rows.
- Fully responsive; the proposals table degrades to cards on mobile.

## Quality Bar

- TypeScript strict; no `any` in application code.
- Zod schema per entity, shared by server action and client form; render field
  errors inline.
- `lib/metrics.ts` is pure and fully unit-tested — cover empty arrays, all-won,
  all-lost, division-by-zero, stale handling, and timezone boundaries.
- Also unit-test the client quality score and each insight rule.
- Seed script is idempotent (`prisma migrate reset --force && prisma db seed`
  always yields the same shape).
- `npm run dev`, `npm run build`, `npm run test`, and `npm run seed` must all
  pass cleanly from a fresh clone.

## Deliverables

1. Full working repo, committed in logical steps.
2. `README.md`: setup, env vars, seeding, CSV format, metric definitions with
   formulas, and how to switch SQLite → Postgres.
3. `.env.example`.
4. `sample-import.csv`.
5. A short `DECISIONS.md` noting any tradeoff you made and why.

## Non-Goals (do not build)

- No scraping or platform API integration — manual entry and CSV only.
- No multi-tenant accounts, billing, or role-based permissions.
- No email/Slack notifications.
- No LLM calls anywhere in the app.
- No mobile native app.

## Build Order

1. Prisma schema + migration + seed
2. `lib/metrics.ts` + tests (before any UI — the UI depends on these signatures)
3. Layout, nav, auth gate, theme
4. `/proposals` table + CRUD + quick-add
5. `/clients` + client detail + quality score
6. `/` dashboard
7. `/team/[id]`
8. `/clients/geography`
9. CSV import/export
10. `/insights`
11. `/settings`, keyboard shortcuts, polish, README

Report progress after each numbered step. If a requirement is ambiguous, pick the
option that keeps metrics derivable from raw events rather than stored as fields,
and note the choice in `DECISIONS.md`.
