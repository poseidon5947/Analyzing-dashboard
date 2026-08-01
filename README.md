# Freelancer Career Analyzer

Internal Next.js app for tracking freelance proposals, clients, contracts, and timestamp-derived funnel analytics.

## Setup

```bash
npm install
copy .env.example .env
npx prisma generate
npm run migrate
npm run seed
npm run dev
```

Set `APP_PASSWORD` in `.env` to enable the simple local password gate. With no password set, the app runs without auth. Prisma resolves SQLite paths relative to `prisma/schema.prisma`, so `file:../data/app.db` creates the requested root-level `data/app.db`.

## Scripts

- `npm run dev` starts Next.js.
- `npm run build` runs `prisma generate` and builds the app.
- `npm run test` runs Vitest unit tests.
- `npm run seed` fills SQLite with deterministic demo data.

## CSV

Use `/settings` to paste CSV content and run a dry-run preview before committing. Extras are ignored and optional fields may be blank. See [sample-import.csv](sample-import.csv).

The import route is `/api/import` and accepts JSON:

```json
{ "csv": "...", "confirm": false }
```

Set `confirm` to `true` after a clean preview to write everything in one transaction.

## Metrics

Rates are never stored. They are computed from `Proposal` timestamps in `lib/metrics.ts`.

- View rate: viewed / sent
- Chat receive rate: replied / sent
- Interview rate: interview / sent
- Offer rate: offer / sent
- Win rate: won / sent
- Reply to win: won / replied
- Avg time to first reply: mean `repliedAt - sentAt` in hours
- Avg time to close: mean `wonAt - sentAt` in days
- Cost per win: connects spent / wins
- Earnings per connect: contract earnings / connects spent
- Avg won deal size: mean won contract earnings
- Pipeline value: bid amount where not won and not lost

Open proposals older than 30 days are flagged stale in the UI.

## SQLite to Postgres

The schema uses Prisma models and JSON fields for array-like values. To switch:

1. Change `datasource db.provider` in `prisma/schema.prisma` from `sqlite` to `postgresql`.
2. Set `DATABASE_URL` to a Postgres connection string.
3. Run `npx prisma migrate dev --name postgres_init`.
4. Run `npm run seed` or import production CSV data.

## Keyboard

- `/` focuses global search.
- `n` opens quick add where available.
- `g d`, `g p`, `g c` jump to Dashboard, Proposals, Clients.
- `?` opens the shortcut sheet.
