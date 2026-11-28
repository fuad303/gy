# TASKS.md — Maidan Platform Implementation Plan

**Last updated:** 2026-07-08  
**Legend:** `[x]` Done · `[ ]` Not started · `[~]` Done v1, revenue v2 changes pending

> For architecture rules, timezone rules, and coding conventions: see **AGENTS.md**  
> For what we're building and why: see **SPEC.md**

---

## 🕐 MANDATORY — Read Before Touching Any File

Server: Germany (CET/CEST). Clients: Afghanistan (UTC+4:30, no DST). Gap = 2.5–3.5 hours.

**Backend time — always use:**
- `slotUtcToLabel(startUtc, timezone)` from `slot.helper.ts` → all `slotTime` fields in event payloads
- `toPostgresDate(date)` from `slot.helper.ts` → all `slotDate` fields
- `addDays(date, n)` from `date-fns-tz` → date arithmetic (never raw `setUTCDate`)
- Never: raw `getUTCHours():getUTCMinutes()` in user-facing strings

**Frontend time — always use:**
- `formatAfghanTime(date)` / `formatAfghanDate(date)` / `getAfghanDateString()` from `@/shared/utils/afghan-time`
- Never: inline `toLocaleTimeString`, `toLocaleDateString`, raw `.getFullYear()` on zoned dates

Full banned/required list: **AGENTS.md** → "MANDATORY TIME & TIMEZONE RULES"

---

## Revenue v2 — Centralized Service Map

Before writing any fee, subscription, or AR logic — use these. Never inline.

| What you need | Where |
|---|---|
| Fee calculation (flat or %) | `money.helper.ts → calculateFee()` |
| Deposit amount | `money.helper.ts → calculateDeposit()` |
| PRO subscriber check | `FeeCalculatorService.isProSubscriber()` |
| Club cut calculation | `FeeCalculatorService.calculateClubCut()` |
| User fee (with PRO check) | `FeeCalculatorService.calculateUserFee()` |
| Online payment toggle | `FeeCalculatorService.isOnlinePaymentEnabled()` |
| Create AR entry | `ArLedgerService.createEntry()` |
| Record AR payment | `ArLedgerService.recordPayment()` |
| Club AR balance | `ArLedgerService.getBalance()` |
| Team creation gate | `FeatureGateService.assertCanCreateTeam()` |
| Matchmaking gate | `FeatureGateService.assertCanSendMatchRequest()` |

---

## Phase 1 — Project Foundation

### 1.1 Monorepo Setup
- [x] Init monorepo with `pnpm workspaces`
- [x] Root `package.json`, `tsconfig.json`, `.env.example`
- [x] `docker-compose.yml` with postgres + redis, named volumes

### 1.2 NestJS App Scaffold (`apps/api`)
- [x] NestJS with TypeScript strict mode
- [x] `app.module.ts`: global config, event emitter, schedule, Prisma
- [x] `GlobalExceptionFilter`, `TransformInterceptor`, `ValidationPipe`
- [x] `@CurrentUser()`, `@Public()`, `@Roles()` decorators
- [x] `RolesGuard` (global)

### 1.3 Prisma Schema (v1 + all changes)
- [x] Core models: User, Club, Slot, Booking, Team, TeamMember, MatchRequest, ChatMessage, Notification, PlatformConfig
- [x] City model + all 34 Afghan provincial capitals seeded
- [x] ClubRegistrationRequest model
- [x] Subscription model (PRO only, no autoRenew)
- [x] Better Auth tables: Session, Account, Verification
- [x] ClubArEntry + ClubArPayment models (AR ledger)
- [x] All enums: ClubCutType, BookingApprovalMode, UserFeeType, SubscriptionTier (PRO only), all notification types
- [x] Club model: cutType, cutValue, cutActive, bookingApprovalMode, arEntries, arPayments
- [x] Booking model: full fee snapshot block (clubCutType/Value/Afn, userFeeType/Value/Afn, isDepositPayment, depositPercent, amountPaidOnline, arEntryId)
- [x] Slot model: depositPercent field
- [x] Migrations run: init, requirements_changes_v2, migrate_to_better_auth, revenue_system_v2

### 1.4 Shared Utilities (`apps/api/src/utils/`)
- [x] `db.helper.ts`: `handlePrismaError()`
- [x] `money.helper.ts`: `toDecimal()`, `splitAmount()` (deprecated), `calculateFee()`, `calculateDeposit()`
- [x] `status.helper.ts`: `assertFound()`, `assertClubApproved()`, `assertClubNotBlocked()`, `assertUserActive()`, `assertTeamActive()`, `assertSlotAvailable()`, `assertBookingPending()`
- [x] `ownership.helper.ts`: `assertOwnership()`, `assertOneOf()`
- [x] `image.helper.ts`: `assertImageLimit()`, `removeImage()`, `assertValidImageFile()`
- [x] `slot.helper.ts`: `localSlotToUtc()`, `isSlotInPast()`, `slotUtcToLabel()`, `toPostgresDate()`
- [x] `pagination.helper.ts`: `parsePagination()`
- [x] `raw-sql.helper.ts` + `raw-sql.types.ts`
- [x] Unit tests for all helpers (91 tests passing)

### 1.5 Seed Data
- [x] 34 Afghan cities (inactive by default)
- [x] PlatformConfig defaults: `user_fee_type`, `user_fee_value`, `user_fee_active`, `online_payment_active`, `team_creation_fee_afn`, `team_creation_fee_active`, `matchmaking_fee_afn`, `matchmaking_fee_active`, `subscription_price_afn`, `subscription_active`, `user_profile_image_upload`, `club_registration_fee_afn`

---

## Phase 2 — Auth Module

- [x] Better Auth config (`auth.config.ts`) — Google OAuth, session-based, custom user fields (role, status, preferredLanguage, fcmToken, cityId)
- [x] `AuthHandlerController` — mounts Better Auth at `/api/auth/*`
- [x] `AuthGuard` — reads session cookie via `auth.api.getSession()`, populates `req.user`
- [x] `RolesGuard`, `@CurrentUser()`, `@Public()`, `@Roles()` decorators
- [x] `AuthService`: `getSession()`, `revokeAllSessions()`
- [x] `GET /auth/me` — returns current session user
- [x] `auth.module.ts`
- [x] `__tests__/auth.service.spec.ts`

---

## Phase 3 — Platform Config Module

- [x] `platform-config.repo.ts` interface + `platform-config.db.ts` implementation
- [x] `platform-config.service.ts`: Redis caching (60s TTL), `get()`, `isActive()`, `getValue()`, `set()`, `getAll()`
- [x] `platform-config.controller.ts`: `GET /platform-config` (public), `PATCH /platform-config/:key` (admin)
- [x] `platform-config.module.ts` (global)
- [x] `__tests__/platform-config.service.spec.ts`

---

## Phase 4 — Storage Module

- [x] `storage.interface.ts` + `IStorageService` token
- [x] `local-storage.service.ts`
- [x] `s3-storage.service.ts`
- [x] `storage.module.ts` (factory: `STORAGE_DRIVER` env)
- [x] Static file serving in `main.ts` for local uploads
- [x] `__tests__/storage.service.spec.ts`

---

## Phase 5 — Users Module

- [x] `users.repo.ts` interface + `users.db.ts` implementation
- [x] DTOs: `UpdateProfileDto` (includes optional `cityId`), `SearchUsersDto`, `QueryUsersDto`
- [x] `users.service.ts`
- [x] `users.controller.ts`
- [x] `users.module.ts`
- [x] `__tests__/users.service.spec.ts`

---

## Phase 6 — Cities Module

- [x] `cities.repo.ts` interface + `cities.db.ts` implementation
- [x] `cities.service.ts` (includes `assertCityActive()`)
- [x] `cities.controller.ts`: `GET /cities` (public), `GET /cities/admin/all` (admin), `PATCH /cities/:id/activate`, `PATCH /cities/:id/deactivate`
- [x] `cities.module.ts`
- [x] All 34 Afghan provincial capitals seeded

---

## Phase 7 — Clubs Module

- [~] `clubs.repo.ts` interface + `clubs.db.ts` implementation
- [~] DTOs: `CreateRegistrationRequestDto`, `RejectRegistrationRequestDto`, `ApproveRegistrationDto` (includes cutType, cutValue, cutActive, bookingApprovalMode, registrationFeeRequired, registrationFeeAfn), `UpdateClubCutDto`, `RecordArPaymentDto`
- [~] `clubs.service.ts`
- [~] `clubs.controller.ts`
- [~] `clubs.module.ts`
- [~] `__tests__/clubs.service.spec.ts`

**Revenue v2 — completed:**
- [x] `approveRegistration()` with cut config fields in DTO
- [x] Registration fee gating (Club not created until `feePaid = true` if fee required)
- [x] `PATCH /admin/clubs/:id/cut` — edit cut config post-approval
- [x] `GET /admin/clubs/:id/ar` — AR balance
- [x] `GET /admin/clubs/:id/ar/entries` — AR entries
- [x] `POST /admin/clubs/:id/ar/payment` — record payment
- [x] All admin endpoints protected with `@Roles(Role.ADMIN)`

---

## Phase 8 — Slots Module

- [~] `slots.repo.ts` interface + `slots.db.ts` implementation
- [~] DTOs: `CreateSlotDto` (includes `depositPercent`), `SlotQueryDto`, `SlotRangeQueryDto`
- [~] `slots.service.ts` (Redis locking, UTC time model, `localSlotToUtc()`, `autoRelease()`)
- [~] `slots.controller.ts`
- [~] `slots.module.ts`
- [~] `__tests__/slots.service.spec.ts`

**Revenue v2 — completed:**
- [x] `depositPercent` added to `CreateSlotDto` (0–100, default 0)
- [x] `depositPercent` passed through repo `create()` to DB
- [x] `findById()` returns full club revenue config fields (cutType, cutValue, cutActive, bookingApprovalMode)

---

## Phase 9 — Payments Module

- [~] `hesabpay.service.ts`, `epay.service.ts`
- [~] `payments.service.ts`: `initiate()`, `verify()`, `calculateSplit()` (deprecated — use FeeCalculatorService)
- [~] `payments.module.ts`
- [~] `__tests__/payments.service.spec.ts`

---

## Phase 9b — Bookings Module

- [~] `bookings.repo.ts` interface (includes `BookingFeeSnapshot`) + `bookings.db.ts` implementation
- [~] DTOs: `CreateBookingDto`, `BookingQueryDto`
- [~] `bookings.service.ts`
- [~] `bookings.controller.ts`
- [~] `bookings.module.ts` (imports FeeCalculatorModule + ArLedgerModule)
- [~] `__tests__/bookings.service.spec.ts`

**Revenue v2 — completed:**
- [x] Fee logic uses `FeeCalculatorService` (per-club cut + user fee + PRO waiver)
- [x] Deposit payment flow (`slot.depositPercent > 0`)
- [x] Fee snapshot on booking record at creation time
- [x] AR entry created in `confirmInPerson()` when fees > 0
- [x] `userFeeWaived` derived from `userFeeAfn.isZero()` (not stored separately)

**Not yet implemented (Phase 19):**
- [ ] Manual-approve mode + approve/reject endpoints
- [ ] `approvalStatus` field on Booking model

---

## Phase 10 — Subscriptions Module

- [~] `subscriptions.repo.ts` interface + `subscriptions.db.ts` implementation
- [~] DTOs: `SubscribeDto`
- [~] `subscriptions.service.ts`
- [~] `subscriptions.controller.ts`
- [~] `subscriptions.module.ts`

**Revenue v2 — completed:**
- [x] PRO only (PLUS removed)
- [x] `autoRenew` field removed
- [x] `adminGrantSubscription()` + `adminRevokeSubscription()` methods
- [x] Validation throws on anything other than PRO tier
- [x] `POST /subscriptions/admin/grant/:userId` — admin grant (wired + guarded)
- [x] `DELETE /subscriptions/admin/revoke/:userId` — admin revoke (wired + guarded)

---

## Phase 10b — Feature Gate Module

- [~] `feature-gate.service.ts`
- [~] `feature-gate.module.ts`

**Revenue v2 — completed:**
- [x] PLUS tier removed (PRO only)
- [x] `assertCanInvitePlayer` removed (inviting is free)
- [x] Routes through `FeeCalculatorService.isProSubscriber()` — never inline subscription check
- [x] `assertCanCreateTeam(userId)` and `assertCanSendMatchRequest(userId)` only

---

## Phase 10c — Fee Calculator Module (NEW — Revenue v2)

- [x] `fee-calculator.service.ts`: `isProSubscriber()`, `calculateUserFee()`, `calculateClubCut()`, `isOnlinePaymentEnabled()`, `getSubscriptionPrice()`, `isSubscriptionActive()`
- [x] `fee-calculator.module.ts`
- [ ] `__tests__/fee-calculator.service.spec.ts` (PENDING)

---

## Phase 10d — AR Ledger Module (NEW — Revenue v2)

- [x] `ar-ledger.repo.ts` interface
- [x] `ar-ledger.db.ts` implementation (atomic `$transaction` in `recordPaymentTransaction()`)
- [x] `ar-ledger.service.ts`: `createEntry()`, `recordPayment()` (oldest-first allocation), `getBalance()`, `getEntries()`, `getPayments()`, `findByBookingId()`
- [x] `ar-ledger.module.ts`
- [ ] `__tests__/ar-ledger.service.spec.ts` (PENDING)

---

## Phase 11 — Jobs Module

- [x] `slot-release.job.ts` — every 5 min → `SlotsService.autoRelease()`
- [x] `inperson-booking-expiry.job.ts` — every 15 min → auto-cancel 24h+ PENDING IN_PERSON bookings
- [x] `subscription-expiry.job.ts` — every 5 min → batch-expire passed subscriptions (PRO only)
- [x] `jobs.module.ts`
- [x] `__tests__/slot-release.job.spec.ts`
- [x] `__tests__/inperson-booking-expiry.job.spec.ts`
- [x] `__tests__/subscription-expiry.job.spec.ts`

---

## Phase 12 — Teams Module

- [~] `teams.repo.ts` interface + `teams.db.ts` implementation
- [~] DTOs: `CreateTeamDto` (includes `cityId`), `UpdateTeamDto`, `InvitePlayerDto`, `RespondInviteDto`, `SetAvailabilityDto`
- [~] `teams.service.ts`
- [~] `teams.controller.ts`
- [~] `teams.module.ts`
- [~] `__tests__/teams.service.spec.ts`

**Revenue v2 — completed:**
- [x] Inline `platformConfig.isActive('team_creation_fee_active')` replaced with `FeatureGateService.assertCanCreateTeam()`

---

## Phase 13 — Matchmaking Module

- [~] `matchmaking.repo.ts` interface + `matchmaking.db.ts` implementation
- [~] DTOs: `SendMatchRequestDto`, `RespondMatchRequestDto`
- [~] `matchmaking.service.ts`
- [~] `matchmaking.controller.ts`
- [~] `matchmaking.module.ts`
- [~] `__tests__/matchmaking.service.spec.ts`

**Revenue v2 — completed:**
- [x] Inline `platformConfig.isActive('matchmaking_fee_active')` replaced with `FeatureGateService.assertCanSendMatchRequest()`

---

## Phase 14 — Chat Module

- [x] `chat.repo.ts` interface + `chat.db.ts` (optimized COUNT query for access control)
- [x] `chat.service.ts` (access control, history, `getHistoryWithoutValidation()`)
- [x] `chat.gateway.ts` (Socket.io with session cookie auth, CORS origin validation)
- [x] `chat.controller.ts`: `GET /chat/:matchRequestId/messages`
- [x] `chat.module.ts`
- [x] `__tests__/chat.service.spec.ts`

---

## Phase 15 — Notifications Module

- [~] `notifications.repo.ts` + `notifications.db.ts`
- [~] `fcm.service.ts`, `sms.service.ts`, `sse.service.ts`
- [~] `notifications.service.ts`
- [~] `notifications.controller.ts` (SSE stream + REST)
- [~] Listeners: `booking.listener.ts`, `club.listener.ts`, `team.listener.ts`, `match.listener.ts`, `user.listener.ts`
- [~] `notifications.module.ts`

**Revenue v2 — completed:**
- [x] `BOOKING_APPROVAL_REQUESTED` notification type + listener
- [x] `BOOKING_APPROVED` notification type + listener
- [x] `BOOKING_INPERSON_FEE_NOTICE` — club owner notified to collect user fee (only when user fee > 0 and not PRO)
- [x] `AR_PAYMENT_RECEIVED` — club owner notified when admin records AR payment

---

## Phase 16 — Health Endpoint

- [x] `health.service.ts` (DB connectivity, uptime, version)
- [x] `health.controller.ts` (`GET /api/health`, `@Public()`)
- [x] `health.module.ts`

---

## Phase 17 — Web Frontend (`apps/web`)

### 17.1 Foundation
- [x] Next.js 14, TypeScript strict, App Router
- [x] Design system: tokens, Button, Input, Modal, Badge, Card, Avatar, LoadingSpinner, Toast, Calendar, StatusIndicator, Typography, Divider
- [x] `shared/api/client.ts` (Axios + session cookie)
- [x] `shared/api/query-client.ts` (TanStack Query)
- [x] `shared/context/LangContext.tsx` (EN/FA/PS, sets `html[dir]`)
- [x] `shared/context/AuthContext.tsx` (Better Auth `useSession`)
- [x] `shared/context/NotificationsContext.tsx` (SSE)
- [x] `shared/cache/invalidation.ts`
- [x] `shared/hooks/useSocket.ts`, `useConfirm.tsx`
- [x] `shared/services/sse.service.ts`, `socket.service.ts`
- [x] `messages/en.json`, `messages/fa.json`, `messages/ps.json` (109+ keys)

### 17.2 Auth Module (wired)
- [x] `modules/auth/api/auth.api.ts`
- [x] `modules/auth/pages/LoginPage.tsx` (Google OAuth)
- [x] Wire into `app/auth/login/page.tsx`

### 17.3 Clubs Module (wired)
- [x] `modules/clubs/api/clubs.api.ts`
- [x] `modules/clubs/components/ClubCard.tsx`
- [x] `modules/clubs/pages/ClubsListPage.tsx`
- [x] Wire into `app/clubs/page.tsx`

### 17.4 Bookings Module (wired)
- [x] `modules/bookings/api/bookings.api.ts`
- [x] `modules/bookings/components/BookingCard.tsx`
- [x] `modules/bookings/pages/BookingsPage.tsx`
- [x] Wire into `app/bookings/page.tsx`

### 17.5 Teams Module (wired)
- [x] `modules/teams/api/teams.api.ts`
- [x] `modules/teams/components/TeamCard.tsx`
- [x] `modules/teams/pages/TeamsPage.tsx`
- [x] Wire into `app/teams/page.tsx`

### 17.6 Matchmaking Module (wired)
- [x] `modules/matchmaking/api/matchmaking.api.ts`
- [x] `modules/matchmaking/components/AvailableTeamCard.tsx`, `MatchRequestCard.tsx`
- [x] `modules/matchmaking/pages/MatchmakingPage.tsx`
- [x] Wire into `app/matchmaking/page.tsx`

### 17.7 Chat Module (wired)
- [x] `modules/chat/api/chat.api.ts`
- [x] `modules/chat/components/MessageBubble.tsx`, `ChatInput.tsx`
- [x] `modules/chat/pages/ChatPage.tsx` (Socket.io real-time)
- [x] Wire into `app/chat/[matchRequestId]/page.tsx`

### 17.8 Club Owner Dashboard (wired)
- [x] `modules/dashboard/api/dashboard.api.ts`
- [x] `modules/dashboard/components/DashboardBookingCard.tsx`, `SlotCard.tsx`
- [x] `modules/dashboard/pages/DashboardPage.tsx`
- [x] Wire into `app/dashboard/page.tsx`

### 17.9 PWA
- [x] `public/manifest.json` (8 icon sizes, standalone, RTL)
- [x] `public/sw.js` (offline support, caching, push handler)
- [x] `app/offline/page.tsx`
- [x] `shared/services/pwa.service.ts`
- [x] `shared/hooks/usePwaInstall.tsx`
- [x] `shared/components/InstallPrompt.tsx`
- [x] PWA meta tags in `app/layout.tsx`

---

## Phase 18 — Admin Dashboard (`apps/admin`)

> **Not started** — Vite + React, directory is empty

- [ ] 18.1 Scaffold (Vite + React, TypeScript, React Router v6)
- [ ] 18.2 Design System (mirror web tokens + same component set)
- [ ] 18.3 Shared Layer (TanStack Query, Axios, AuthContext)
- [ ] 18.4 Auth Module (email + password login, protect all routes)
- [ ] 18.5 Users Module — view all, block/unblock, grant/revoke PRO subscription
- [ ] 18.6 Clubs Module — approve registrations (with cut config form), edit cut, block/unblock, AR ledger view + record payment
- [ ] 18.7 Teams Module — view all, block/unblock
- [ ] 18.8 Bookings Module — view all, filter by status/date/payment method
- [ ] 18.9 Payments & AR Module — revenue summary, AR entries per club, record payment modal
- [ ] 18.10 Config Module — manage all platform config keys including all revenue v2 keys
- [ ] 18.11 Dashboard Overview — summary stats

---

## Phase 19 — Remaining Backend (Manual-Approve Flow)

The only unimplemented revenue v2 item is the MANUAL booking approval mode:

- [ ] Add `approvalStatus` enum to `enums.prisma`: `PENDING_APPROVAL | APPROVED | REJECTED`
- [ ] Add `approvalStatus` field to `Booking` model in `booking.prisma`
- [ ] Run migration: `prisma migrate dev --name booking_approval_status`
- [ ] Update `BookingsService.createBooking()` — if `club.bookingApprovalMode === 'MANUAL'`, create booking with `approvalStatus = PENDING_APPROVAL`, do NOT lock slot yet
- [ ] Add `BookingsService.approveBooking(bookingId, clubOwnerId)` — verifies ownership, sets `approvalStatus = APPROVED`, locks slot, notifies user to pay
- [ ] Add `BookingsService.rejectBooking(bookingId, clubOwnerId)` — verifies ownership, sets `approvalStatus = REJECTED`, emits `booking.rejected` event
- [ ] Add `POST /bookings/:id/approve` controller endpoint (club owner only)
- [ ] Add `POST /bookings/:id/reject` controller endpoint (club owner only)
- [ ] Emit `booking.approval_requested` event on booking creation in MANUAL mode
- [ ] Emit `booking.approved` event when club owner approves
- [ ] Update `__tests__/bookings.service.spec.ts` for manual-approve flows

---

## Phase 20 — E2E QA

- [ ] Full online booking flow: browse → slot → lock → pay → confirmation
- [ ] Deposit booking flow: slot with depositPercent > 0 → user pays deposit + user fee → BOOKED
- [ ] In-person booking flow: book → club confirms → AR entry created with correct amounts
- [ ] Manual-approve flow: book → PENDING_APPROVAL → club approves → user pays → BOOKED
- [ ] Manual-approve rejection: club rejects → slot returns AVAILABLE → user notified
- [ ] PRO user booking: user fee waived, club cut still applies, no fee notification to club
- [ ] AR partial payment: admin records partial → paidAfn updated, entry unsettled
- [ ] AR full payment: admin records full → entry settled, settledAt set
- [ ] Subscription flow: user purchases PRO → user fee waived on next booking
- [ ] Subscription expiry: expires → user immediately treated as non-subscriber
- [ ] Admin cut edit: new value applies to future bookings only
- [ ] Team creation fee: off = free, on non-PRO = pays, on PRO = free
- [ ] Matchmaking fee: same pattern as team creation
- [ ] Cancellation: cancel → slot released, refund instructions shown
- [ ] User profile image toggle: off = upload hidden
- [ ] Slot auto-release: cron fires, expired BOOKED slots → AVAILABLE
- [ ] SSE real-time: second tab sees slot change without refresh
- [ ] Socket.io chat: two matched teams, message real-time on both sides
- [ ] i18n: switch Dari → RTL layout, all strings translated
- [ ] Admin block/unblock club: disappears from player view
- [ ] All notification events fire with correct recipients
- [ ] PWA: install Android home screen, standalone mode works
- [ ] PWA offline: offline.html shown when network disabled
- [ ] PWA push: FCM token registered, test push received

---

## Phase 21 — Docker & Deployment

- [ ] `apps/api/Dockerfile`
- [ ] `apps/web/Dockerfile`
- [ ] `apps/admin/Dockerfile`
- [ ] Update `docker-compose.yml` with all three app services
- [ ] `README.md` deployment steps

---

## Completion Summary

| Area | Status |
|---|---|
| Backend foundation (Phase 1) | ✅ Complete |
| Auth — Better Auth (Phase 2) | ✅ Complete |
| Platform Config (Phase 3) | ✅ Complete |
| Storage (Phase 4) | ✅ Complete |
| Users (Phase 5) | ✅ Complete |
| Cities (Phase 6) | ✅ Complete |
| Clubs v1 (Phase 7) | ✅ v1 complete |
| Clubs revenue v2 | ✅ Complete |
| Slots v1 (Phase 8) | ✅ v1 complete |
| Slots revenue v2 | ✅ Complete |
| Payments (Phase 9) | ✅ v1 complete (calculateSplit deprecated) |
| Bookings v1 (Phase 9b) | ✅ v1 complete |
| Bookings revenue v2 | 🔄 Mostly done — manual-approve flow pending |
| Subscriptions (Phase 10) | ✅ v2 complete (PRO only, admin grant/revoke wired) |
| Feature Gate (Phase 10b) | ✅ v2 complete |
| FeeCalculatorService (Phase 10c) | ✅ Complete |
| ArLedgerService (Phase 10d) | ✅ Complete |
| Jobs (Phase 11) | ✅ Complete |
| Teams (Phase 12) | ✅ v2 complete |
| Matchmaking (Phase 13) | ✅ v2 complete |
| Chat (Phase 14) | ✅ Complete |
| Notifications v1 (Phase 15) | ✅ v1 complete |
| Notifications revenue v2 | ✅ Complete |
| Health endpoint (Phase 16) | ✅ Complete |
| Web frontend (Phase 17) | ✅ Complete (all modules wired + PWA) |
| Admin dashboard (Phase 18) | ⬜ Not started |
| Manual-approve booking flow (Phase 19) | ⬜ Not started |
| E2E QA (Phase 20) | ⬜ Not started |
| Docker/Deployment (Phase 21) | ⬜ Not started |
| **Overall** | **~65%** |

> Next migration to run when starting work: `npx prisma migrate dev --name revenue_system_v2`
