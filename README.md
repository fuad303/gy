# Maidan — Futsal Platform

Monorepo for the Afghan futsal booking platform.

- `apps/api` — NestJS backend (REST API, Socket.io chat, cron jobs, Prisma + PostgreSQL, Redis)
- `apps/web` — Next.js player + club-owner app (PWA, i18n EN/FA/PS, RTL)
- `apps/admin` — Vite + React admin dashboard

## Prerequisites

No Docker required — everything runs natively:

- **Node.js 20+** and **pnpm**
- **PostgreSQL** on `localhost:5432` with a `maidan` database
- **Redis** on `localhost:6379` (used for config cache, slot locks, and BullMQ jobs)

### One-command setup (macOS / Linux / Windows)

```bash
node scripts/setup.mjs   # or: pnpm setup
```

The script detects your OS and installs anything missing (PostgreSQL, Redis,
pnpm), creates the `maidan` role + database, writes `.env` files from the
examples, runs `pnpm install`, and applies Prisma migrations. On Linux without
sudo it compiles Redis from source into `~/.local`.

### Manual setup

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # fill in secrets
cp apps/web/.env.example apps/web/.env   # set NEXT_PUBLIC_API_URL
pnpm --filter maidan-api migrate:deploy

pnpm dev:api      # http://localhost:3000
pnpm dev:web      # http://localhost:3001
pnpm dev:admin    # http://localhost:3002
```

### Required env vars (`apps/api/.env`)

- `DATABASE_URL`, `REDIS_URL`
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `HESABPAY_API_KEY`, `HESABPAY_BASE_URL` (optional — gateway disabled without key)
- `EPAY_API_KEY`, `EPAY_BASE_URL` (optional)
- `API_BASE_URL` — public API URL used to build payment callback URLs
- `PLATFORM_TIMEZONE` — `Asia/Kabul`
- `FCM_*` / SMS gateway vars — optional, notifications degrade gracefully

## Tests & builds

```bash
pnpm --filter maidan-api test   # Jest unit tests
pnpm build:api
pnpm build:web
pnpm build:admin
```

## Notes

- All money is AFN (`Prisma.Decimal`); fee/cut logic lives in `fee-calculator` + `money.helper` — never duplicate it.
- Server stores slots in UTC; display uses `slot.helper.ts` (api) / `afghan-time.ts` (web). See `AGENTS.md`.
- Admin dashboard requires an account with `role = ADMIN`.
