# Maidan — Futsal Platform

Monorepo for the Afghan futsal booking platform.

- `apps/api` — NestJS backend (REST API, Socket.io chat, cron jobs, Prisma + PostgreSQL, Redis)
- `apps/web` — Next.js player + club-owner app (PWA, i18n EN/FA/PS, RTL)
- `apps/admin` — Vite + React admin dashboard

## Local development

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # fill in secrets
pnpm --filter api prisma migrate deploy
pnpm dev:api      # http://localhost:3000
pnpm dev:web      # http://localhost:3001
pnpm dev:admin    # http://localhost:3002
```

## Docker deployment

Requires Docker + Docker Compose. PostgreSQL and Redis are included as services.

```bash
cp apps/api/.env.example apps/api/.env   # set real secrets (see below)
docker compose up -d --build
```

Services:

| Service | URL | Notes |
|---|---|---|
| api | http://localhost:3000 | Runs `prisma migrate deploy` on start |
| web | http://localhost:3001 | Next.js app |
| admin | http://localhost:3002 | Vite build served by nginx; `/api` proxied to api |
| db | localhost:5432 | PostgreSQL 16 |
| redis | localhost:6379 | Redis 7 |

Uploaded files persist in the `uploads` volume; DB data in `pgdata`.

### Required env vars (`apps/api/.env`)

- `DATABASE_URL`, `REDIS_URL` — overridden by compose to point at the `db`/`redis` services
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `HESABPAY_API_KEY`, `HESABPAY_BASE_URL` (optional — gateway disabled without key)
- `EPAY_API_KEY`, `EPAY_BASE_URL` (optional)
- `API_BASE_URL` — public API URL used to build payment callback URLs
- `PLATFORM_TIMEZONE` — `Asia/Kabul`
- `FCM_*` / SMS gateway vars — optional, notifications degrade gracefully

## Tests & builds

```bash
pnpm --filter api test        # Jest unit tests
pnpm --filter api build
pnpm --filter web build
pnpm --filter admin build
```

## Notes

- All money is AFN (`Prisma.Decimal`); fee/cut logic lives in `fee-calculator` + `money.helper` — never duplicate it.
- Server stores slots in UTC; display uses `slot.helper.ts` (api) / `afghan-time.ts` (web). See `AGENTS.md`.
- Admin dashboard requires an account with `role = ADMIN`.
