# AGENTS.md — Futsal Platform Architecture & Development Guide

This document defines the architecture, rules, and conventions for developing the Futsal Platform. Every agent, developer, or contributor must follow these rules strictly when adding or modifying any module.

---

## 🕐 MANDATORY TIME & TIMEZONE RULES — READ FIRST, APPLIES EVERYWHERE

> **These rules apply to every file in this project — backend, frontend, jobs, tests, listeners, helpers. No exceptions.**
> Server is in Germany (CET/CEST — UTC+1 or UTC+2). Clients are in Afghanistan (AFT — UTC+4:30, no DST). The gap is 2.5–3.5 hours depending on DST. Using server local time causes silent, hard-to-debug correctness bugs.

### Pre-built Utilities — ALWAYS use these. NEVER reinvent them inline.

#### Backend — `apps/api/src/utils/slot.helper.ts`

| Function | Use when |
|---|---|
| `localSlotToUtc(date, hour, timezone)` | Converting client-submitted local date+hour to UTC for DB storage |
| `isSlotInPast(startUtc)` | Checking if a slot time has passed |
| `slotUtcToLabel(startUtc, timezone)` | Building human-readable slot time strings for **notifications, emails, SMS** — returns e.g. `"23:00 – 00:00"` in Kabul local time |
| `toPostgresDate(date)` | Building `YYYY-MM-DD` strings for DB queries — uses UTC methods, never local |

#### Frontend — `apps/web/src/shared/utils/afghan-time.ts`

| Function | Use when |
|---|---|
| `getAfghanDateString()` | Getting today's date as `YYYY-MM-DD` in Kabul timezone |
| `getAfghanTime()` | Getting current time as a Kabul-zoned Date object |
| `formatAfghanDate(date)` | Displaying a UTC date/ISO string as a full date+time in Kabul tz — e.g. `"15 Jul 2026, 23:00"` |
| `formatAfghanTime(date)` | Displaying a UTC date/ISO string as time-only in Kabul tz — e.g. `"23:00"` |

### What Is BANNED

```typescript
// ❌ BANNED on server — uses server local timezone (Germany), not Afghanistan
new Date().getHours()
new Date().getDate()
new Date().getMonth()
new Date().getFullYear()
new Date(year, month, day)              // local constructor
date.setHours(...)                      // sets local hours
date.toISOString().split('T')[0]        // only safe for UTC-normalized dates
`${date.getUTCHours()}:${date.getUTCMinutes()}` // raw UTC time string in user-facing content

// ❌ BANNED on frontend — inline formatters that duplicate the shared util
new Date(str).toLocaleTimeString('en-US', { timeZone: 'Asia/Kabul', ... })
new Date(str).toLocaleDateString('en-US', { timeZone: 'Asia/Kabul', ... })
toZonedTime(date, KABUL_TZ).getFullYear()  // raw JS methods on zoned Date — fragile in SSR
toZonedTime(date, KABUL_TZ).getMonth()
toZonedTime(date, KABUL_TZ).getDate()
```

### What Is REQUIRED

```typescript
// ✅ BACKEND — event payloads with slot times
import { slotUtcToLabel, toPostgresDate } from '../utils/slot.helper.js';
slotTime: slotUtcToLabel(slot.startUtc, this.timezone),  // e.g. "23:00 – 00:00" Kabul local
slotDate: toPostgresDate(slot.startUtc),                 // e.g. "2026-07-15" UTC date

// ✅ BACKEND — end-of-day boundary for date range queries
import { addDays, subMilliseconds } from 'date-fns-tz';
const endOfDay = subMilliseconds(addDays(localSlotToUtc(date, 0, timezone), 1), 1);

// ✅ BACKEND — adding days to a UTC date
import { addDays } from 'date-fns-tz';
const expiresAt = addDays(startedAt, 30);

// ✅ FRONTEND — displaying any UTC date/time to the user
import { formatAfghanTime, formatAfghanDate } from '@/shared/utils/afghan-time';
formatAfghanTime(slot.startUtc)   // "23:00"
formatAfghanDate(slot.startUtc)   // "15 Jul 2026, 23:00"

// ✅ FRONTEND — getting today's date for API queries or calendar defaults
import { getAfghanDateString } from '@/shared/utils/afghan-time';
getAfghanDateString()   // "2026-07-15"
```

### The Law in One Sentence

> **On the backend: store and compare in UTC, display using `slotUtcToLabel`. On the frontend: always import from `afghan-time.ts`, never write inline formatters.**

---

---

## Project Structure (Monorepo)

```
futsal-platform/
├── apps/
│   ├── api/        # NestJS backend
│   ├── web/        # Next.js player + club owner frontend
│   └── admin/      # Vite + React internal admin dashboard
├── packages/
│   ├── types/      # Shared TypeScript types/interfaces
│   └── utils/      # Shared utility functions
├── docker-compose.yml
└── .env
```

---

## Backend Architecture (`apps/api`)

### Tech Stack
- **Framework**: NestJS (TypeScript)
- **ORM**: Prisma
- **Database**: PostgreSQL
- **Cache & Locking**: Redis (via ioredis)
- **Queue / Jobs**: BullMQ (Redis-backed)
- **Auth**: Better Auth — Session-based authentication with Google OAuth, email/password, and magic links
- **Real-time**: Socket.io (`@nestjs/platform-socket.io`)
- **File Storage**: Abstracted — Multer/local by default, S3-ready via `STORAGE_DRIVER` env flag
- **Payments**: HesabPay + ePay SDK wrappers
- **Notifications**: FCM (push) + SSE (in-app real-time) + SMS gateway

### Source Structure

```
apps/api/src/
├── main.ts
├── app.module.ts
├── db.service.ts                  # PrismaService singleton
├── common/
│   ├── decorators/                # @CurrentUser, @Roles, @Public
│   ├── guards/                    # JwtAuthGuard, RolesGuard
│   ├── interceptors/              # TransformInterceptor, LoggingInterceptor
│   ├── filters/                   # GlobalExceptionFilter
│   └── types/                     # Shared enums, role constants
├── utils/
│   ├── db.helper.ts               # handlePrismaError utility
│   └── money.helper.ts            # AFN decimal helpers
├── modules/
│   ├── auth/
│   ├── users/
│   ├── clubs/
│   ├── slots/
│   ├── bookings/
│   ├── teams/
│   ├── matchmaking/
│   ├── chat/
│   ├── notifications/
│   ├── payments/
│   ├── storage/
│   ├── platform-config/
│   └── jobs/
└── prisma/
    ├── schema.prisma
    ├── migrations/
    └── seed.ts
```

### Module Structure (MANDATORY)

Every backend module MUST follow this exact structure:

```
{module}/
├── {module}.module.ts
├── {module}.controller.ts
├── {module}.service.ts
├── repo/
│   ├── {module}.repo.ts     # Interface (contract)
│   └── {module}.db.ts       # Prisma implementation
├── dto/
│   ├── create-*.dto.ts
│   └── update-*.dto.ts
└── __tests__/
    └── {module}.service.spec.ts
```

### The Golden Rules (NEVER VIOLATE)

#### Rule 1: Service → Repo Interface → DB Implementation
```
Controller → Service → {Module}Repo (interface) → {Module}Db (implementation)
```
- The service ALWAYS calls `this.repo.someMethod()` — never `this.db.someModel.findMany()`
- The controller ALWAYS delegates to the service — no logic in controllers
- The DB implementation (`*.db.ts`) ALWAYS implements the repo interface (`*.repo.ts`)

#### Rule 2: No Business Logic in DB Layer
- `*.db.ts` files contain ONLY Prisma calls and `handlePrismaError` wrapping
- No `if/else` business decisions in DB files
- No calculations, validations, or domain rules in DB files
- Transactions (`$transaction`) are allowed in DB files for atomicity

#### Rule 3: No Direct DB Calls from Service
- Services NEVER import `DbService` directly
- Services NEVER call `prisma.*` or `this.db.*`
- All DB access goes through the repo interface

#### Rule 4: Controllers are Thin
- Controllers only handle HTTP concerns: extract params, call service, return response
- No business logic in controllers
- Use `@CurrentUser()` decorator to get the authenticated user

#### Rule 5: Always Use handlePrismaError
- Every Prisma call in `*.db.ts` MUST be wrapped in try/catch
- Always call `handlePrismaError(error, { entity, onNotFound, onConflict })` in catch blocks

#### Rule 6: Currency is Always AFN
- All monetary values are stored and displayed in Afghan Afghani (AFN)
- Use `toDecimal()` from `money.helper.ts` for all decimal arithmetic
- Never use native JS floating point for money calculations

#### Rule 7: Platform Config is Never Hardcoded
- Fee percentages, toggle flags, and configurable values are ALWAYS read from `PlatformConfigService`
- `PlatformConfigService` caches values in Redis — never hit the DB for config on every request
- No hardcoded fee values anywhere in the codebase

#### Rule 8: Storage is Always Accessed via IStorageService
- Never call Multer or S3 SDK directly from a module
- Always inject and use `IStorageService` (the abstraction)
- The active implementation is determined by `STORAGE_DRIVER` env variable (`local` | `s3`)

#### Rule 9: Notifications are Event-Driven
- Modules NEVER call `NotificationsService` directly
- Modules emit domain events via NestJS `EventEmitter2` (e.g., `booking.created`, `match.accepted`)
- `notifications/listeners/` picks up events and fans out to FCM / SSE / SMS
- This keeps modules decoupled from the notification system

#### Rule 10: Slot Locking via Redis
- Before confirming a booking, ALWAYS acquire a Redis lock on the slot (5-minute TTL)
- Lock key format: `slot:lock:{slotId}`
- Use `SETNX` (set if not exists) — if lock fails, slot is unavailable
- On payment success → write to PostgreSQL → release/update Redis cache
- On payment failure or timeout → Redis TTL auto-releases the lock

---

#### 🚨 CRITICAL RULE — Rule 11: Always Use UTC for All Date/Time Operations on the Server

> **THIS IS A HIGH-SEVERITY RULE. ANY VIOLATION MUST BE CAUGHT IMMEDIATELY IN CODE REVIEW.**
> **Review agents MUST flag any violation of this rule as a blocking issue — do not approve the PR.**

**Background:**
The server may be hosted in any region (currently Germany/Europe, potentially India or elsewhere in the future).
Users are in Afghanistan (UTC+4:30). The gap between server local time and Afghanistan time can vary from 2.5 to 3.5 hours depending on DST in the server's region.
Using server local time for any date/time calculation will produce **silent, hard-to-debug correctness bugs** — slots released too early, bookings accepted for past slots, cron jobs firing at the wrong local time.

**THE RULE:**
All server-side date/time operations MUST use UTC methods. Server local time MUST NEVER be used.

**BANNED — Never use these in server code:**
```typescript
// ❌ ALL OF THESE ARE BANNED — they use server local timezone
new Date().getHours()
new Date().getMinutes()
new Date().getFullYear()
new Date().getMonth()
new Date().getDate()
new Date().getDay()
new Date(year, month, day)          // local time constructor — BANNED
new Date(year, month, day, hour)    // local time constructor — BANNED
date.setHours(...)                  // sets local hours — BANNED
date.setFullYear(...)               // sets local year — BANNED
date.setMonth(...)                  // sets local month — BANNED
date.setDate(...)                   // sets local date — BANNED
```

**REQUIRED — Always use these instead:**
```typescript
// ✅ ALL OF THESE ARE SAFE — they use UTC, server location irrelevant
new Date().getUTCHours()
new Date().getUTCMinutes()
new Date().getUTCFullYear()
new Date().getUTCMonth()
new Date().getUTCDate()
new Date().getUTCDay()
Date.UTC(year, month, day)          // ✅ UTC constructor
Date.UTC(year, month, day, hour)    // ✅ UTC constructor
date.setUTCHours(...)               // ✅ sets UTC hours
date.setUTCFullYear(...)            // ✅ sets UTC year
date.setUTCMonth(...)               // ✅ sets UTC month
date.setUTCDate(...)                // ✅ sets UTC date
```

**Correct pattern for building a UTC date boundary:**
```typescript
// ✅ CORRECT — fully UTC, works on any server anywhere in the world
const now = new Date();
const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
const currentHour = now.getUTCHours();

// ❌ WRONG — mixes local date with UTC hour, breaks when server moves
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // local
const currentHour = now.getUTCHours(); // UTC — MISMATCH
```

**Review Checklist — reviewers MUST verify:**
- [ ] No `getHours()`, `getDate()`, `getMonth()`, `getFullYear()` calls anywhere in `*.service.ts`, `*.db.ts`, `*.helper.ts`, or cron/job files
- [ ] No `new Date(year, month, day)` constructors (without UTC)
- [ ] All date boundary construction uses `Date.UTC(...)` or `getUTC*()` methods
- [ ] All slot expiry, booking validation, and cron job logic uses UTC exclusively

**This rule applies to:** all files in `apps/api/src/` — services, DB implementations, helpers, job processors, and cron schedulers.

---

### Example: Correct Module Implementation

```typescript
// clubs.repo.ts — Interface (contract only, no implementation)
export interface ClubsRepo {
  findAll(): Promise<Club[]>;
  findById(id: string): Promise<Club>;
  create(dto: CreateClubDto): Promise<Club>;
}

// clubs.db.ts — Prisma implementation (no business logic)
@Injectable()
export class ClubsDb implements ClubsRepo {
  constructor(private readonly db: DbService) {}

  async findAll() {
    try {
      return await this.db.club.findMany({ where: { status: 'APPROVED' } });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }
}

// clubs.service.ts — Business logic only, calls repo interface
@Injectable()
export class ClubsService {
  constructor(private readonly repo: ClubsRepo) {}

  async getApprovedClubs() {
    return this.repo.findAll(); // ✅ via interface, never direct DB
  }
}

// clubs.controller.ts — HTTP layer only
@Controller('clubs')
export class ClubsController {
  constructor(private readonly service: ClubsService) {}

  @Get()
  findAll() {
    return this.service.getApprovedClubs(); // ✅ delegates to service
  }
}
```

---

## Frontend Architecture

### Web App (`apps/web`) — Next.js

**Tech Stack:**
- Next.js 14 (App Router, TypeScript)
- TanStack Query (server state, caching)
- Zustand (minimal client state — auth, notifications)
- Axios (HTTP client)
- Socket.io client (real-time chat)
- next-intl (i18n — English, Dari, Pashto with RTL support)
- Zod (form validation)
- React Hook Form
- **next-pwa** (PWA — service worker, offline support, installable on Android/iOS)

**Source Structure:**
```
apps/web/src/
├── app/
│   └── [locale]/              # i18n routing (en, fa, ps)
│       ├── layout.tsx
│       ├── page.tsx
│       ├── auth/
│       │   ├── login/page.tsx
│       │   └── register/page.tsx
│       ├── clubs/
│       │   ├── page.tsx
│       │   └── [id]/page.tsx
│       ├── bookings/page.tsx
│       ├── teams/
│       │   ├── page.tsx
│       │   └── matchmaking/page.tsx
│       ├── chat/
│       │   └── [matchId]/page.tsx
│       └── dashboard/         # Club owner dashboard
│           ├── page.tsx
│           ├── slots/page.tsx
│           ├── bookings/page.tsx
│           └── profile/page.tsx
├── design-system/
│   ├── tokens.ts              # Colors, spacing, typography, shadows
│   ├── index.ts               # Barrel export
│   └── components/
│       ├── Button.tsx
│       ├── Input.tsx
│       ├── Card.tsx
│       ├── Modal.tsx
│       ├── Badge.tsx
│       ├── Avatar.tsx
│       ├── Typography.tsx
│       ├── Divider.tsx
│       ├── LoadingSpinner.tsx
│       ├── StatusIndicator.tsx
│       ├── Calendar.tsx       # Slot booking calendar primitive
│       └── Toast.tsx
├── modules/
│   ├── auth/
│   │   ├── api/auth.api.ts
│   │   ├── components/
│   │   ├── pages/
│   │   ├── types/
│   │   └── zod/
│   ├── clubs/
│   ├── bookings/
│   ├── teams/
│   ├── matchmaking/
│   ├── chat/
│   └── dashboard/
└── shared/
    ├── api/           # Axios instance + interceptors
    ├── cache/         # TanStack Query client + cache policies + invalidation
    ├── components/    # Shared composite components (LanguageSwitcher, NotificationBell)
    ├── config/
    ├── context/       # AuthContext, NotificationsContext
    ├── hooks/         # useAuth, useNotifications, useSocket, useConfirm, usePermission
    ├── services/      # socket.service.ts, sse.service.ts
    ├── types/
    ├── utils/
    ├── validation/
    └── styles/
```

---

### Admin Dashboard (`apps/admin`) — Vite + React

**Tech Stack:**
- Vite + React (TypeScript)
- TanStack Query
- Zustand
- Axios
- Zod + React Hook Form
- React Router v6

**Source Structure:**
```
apps/admin/src/
├── App.tsx
├── main.tsx
├── design-system/
│   ├── tokens.ts
│   ├── index.ts
│   └── components/
│       ├── Button.tsx
│       ├── Input.tsx
│       ├── Card.tsx
│       ├── Modal.tsx
│       ├── Badge.tsx
│       ├── Avatar.tsx
│       ├── Typography.tsx
│       ├── Divider.tsx
│       ├── LoadingSpinner.tsx
│       ├── StatusIndicator.tsx
│       └── Toast.tsx
├── modules/
│   ├── auth/
│   │   ├── api/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── types/
│   │   └── zod/
│   ├── dashboard/
│   ├── users/
│   ├── clubs/
│   ├── teams/
│   ├── bookings/
│   ├── payments/
│   └── config/        # Fee toggles, platform settings, image upload toggle
├── shared/
│   ├── api/
│   ├── cache/
│   ├── components/
│   ├── config/
│   ├── context/
│   ├── hooks/
│   ├── services/
│   ├── types/
│   ├── utils/
│   ├── validation/
│   └── styles/
├── layouts/
└── router/
```

---

### Frontend Module Structure (MANDATORY — both web and admin)

Every frontend module MUST follow this exact structure:

```
{module}/
├── api/
│   └── {module}.api.ts      # All API calls for this module
├── components/              # Module-specific UI components
├── pages/                   # Full page components
├── types/                   # Module-specific TypeScript types
└── zod/                     # Zod validation schemas
```

---

### Frontend Golden Rules

#### Rule 1: API Calls Only in api/ Folder
- No `axios.get(...)` or `fetch(...)` inside components or pages
- All API calls go in `{module}/api/{module}.api.ts`
- Use TanStack Query hooks (`useQuery`, `useMutation`) to call api functions

#### Rule 2: Design System First
- Never use raw HTML elements for UI primitives (no raw `<button>`, `<input>` in modules)
- Always use `design-system` components: `<Button>`, `<Input>`, `<Card>`, etc.
- Design tokens (`tokens.ts`) are the single source of truth for colors, spacing, typography
- Never hardcode color values or spacing in component files

#### Rule 3: Pages are Thin
- Page components only compose module components and handle routing concerns
- No business logic or direct API calls in page files

#### Rule 4: Shared vs Module
- If a component, hook, or utility is used by more than one module → it goes in `shared/`
- If it's used by only one module → it stays inside that module
- Never import from one module into another module directly

#### Rule 5: Zod for All Forms
- Every form input MUST have a corresponding Zod schema in the module's `zod/` folder
- Use React Hook Form + Zod resolver for all forms
- Never validate form input manually outside of Zod schemas

#### Rule 6: RTL Support (web app only)
- All layout components must support RTL for Dari/Pashto
- Use CSS logical properties (`margin-inline-start` instead of `margin-left`)
- All user-facing strings go in locale JSON files (`en.json`, `fa.json`, `ps.json`)
- Never hardcode display strings in components

#### Rule 7: TanStack Query for Server State
- Never use `useState` + `useEffect` to fetch data
- Always use `useQuery` for reads and `useMutation` for writes
- Cache invalidation is defined in `shared/cache/invalidation.ts`

#### Rule 8: No Direct Socket.io or SSE in Components
- Components never instantiate socket connections directly
- Use `shared/hooks/useSocket.ts` for real-time chat
- Use `shared/hooks/useNotifications.ts` for SSE notification stream
- Socket and SSE services are initialized once at the app level

#### Rule 9: PWA — Service Worker and Push Notifications (web app only)
- The web app is a PWA — installable on Android/iOS home screens
- Service worker is managed by `next-pwa` — never write a custom service worker manually
- FCM background push is handled via `public/firebase-messaging-sw.js` only
- FCM token registration is handled in `shared/services/pwa.service.ts` — never inline in components
- Use `shared/hooks/usePwaInstall.ts` to handle the install prompt — never listen to `beforeinstallprompt` directly in components
- All PWA icons, `manifest.json`, and `offline.html` live in `public/`
- Brand colors in `manifest.json` MUST match `tokens.ts` — never hardcode hex values
- The admin dashboard (`apps/admin`) is NOT a PWA — no service worker, no manifest needed there

---

## Database Conventions

- All primary keys are UUIDs (`@id @default(uuid())`)
- All tables have `createdAt` and `updatedAt` timestamps
- Soft deletes only — use `isActive: boolean` or `status` enum, never hard delete user/club/team data
- All monetary fields use `Decimal` type in Prisma (never `Float`)
- Enum values are SCREAMING_SNAKE_CASE
- All amounts are in AFN (Afghan Afghani)

---

## Platform Config Keys (Reference)

| Key | Default | Description |
|-----|---------|-------------|
| `user_fee_type` | `FLAT` | How user platform fee is calculated: `FLAT` or `PERCENTAGE` |
| `user_fee_value` | `0` | User fee amount (AFN or %) |
| `user_fee_active` | `false` | Toggle user fee on/off |
| `online_payment_active` | `true` | Toggle HesabPay/ePay on/off |
| `team_creation_fee_afn` | `200` | Flat fee to create a team (AFN) |
| `team_creation_fee_active` | `false` | Toggle team creation fee on/off |
| `matchmaking_fee_afn` | `100` | Flat fee per match request sent (AFN) |
| `matchmaking_fee_active` | `false` | Toggle matchmaking fee on/off |
| `subscription_price_afn` | `500` | Monthly PRO subscription price (AFN) |
| `subscription_active` | `false` | Toggle — when false, subscriptions cannot be purchased |
| `user_profile_image_upload` | `false` | Toggle user profile image upload on/off |

All config values are managed via the admin dashboard and cached in Redis (60s TTL). **Never hardcode any of these values.**

---

## Environment Variables

```env
# App
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/futsal

# Redis
REDIS_URL=redis://localhost:6379

# Auth
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Storage
STORAGE_DRIVER=local        # local | s3
LOCAL_UPLOAD_PATH=./uploads
AWS_BUCKET_NAME=
AWS_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=

# Payments
HESABPAY_API_KEY=
EPAY_API_KEY=

# Firebase (FCM)
FIREBASE_PROJECT_ID=
FIREBASE_PRIVATE_KEY=
FIREBASE_CLIENT_EMAIL=

# SMS Gateway
SMS_GATEWAY_URL=
SMS_GATEWAY_KEY=
```

---

## Helper Functions & Shared Utilities

### Golden Rule: Check Here Before Writing Any Fee, Subscription, or AR Logic

| What you need | Where it lives | Never inline |
|---|---|---|
| Calculate a fee (flat or %) | `money.helper.ts → calculateFee()` | ✅ |
| Calculate a deposit amount | `money.helper.ts → calculateDeposit()` | ✅ |
| Check if user is PRO subscriber | `FeeCalculatorService.isProSubscriber()` | ✅ |
| Calculate club cut from a booking | `FeeCalculatorService.calculateClubCut()` | ✅ |
| Calculate user fee (with PRO check) | `FeeCalculatorService.calculateUserFee()` | ✅ |
| Check if online payment is enabled | `FeeCalculatorService.isOnlinePaymentEnabled()` | ✅ |
| Create an AR ledger entry | `ArLedgerService.createEntry()` | ✅ |
| Record an AR payment | `ArLedgerService.recordPayment()` | ✅ |
| Get club AR balance | `ArLedgerService.getBalance()` | ✅ |
| Team creation gate check | `FeatureGateService.assertCanCreateTeam()` | ✅ |
| Matchmaking gate check | `FeatureGateService.assertCanSendMatchRequest()` | ✅ |
| Assert slot is AVAILABLE | `status.helper.ts → assertSlotAvailable()` | ✅ |
| Assert booking is PENDING | `status.helper.ts → assertBookingPending()` | ✅ |

### When to Create a New Helper

Create in `apps/api/src/utils/` when logic is:
- Needed by 2+ modules
- A pure computation with no module dependencies
- Has no side effects

Do NOT create helpers for:
- Module-specific business logic (belongs in service)
- Single-use functions
- Functions that require NestJS injection (use services instead)

---

## Git Conventions

- Feature branches: `feature/{feature-name}`
- Bugfix branches: `fix/{bug-description}`
- Never commit directly to `main`
- PR must pass build + tests before merge
- Commit message prefixes: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`
