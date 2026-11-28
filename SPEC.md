# SPEC.md — Maidan Platform (میدان)

**Last updated:** 2026-07-08  
**Status:** Living document — reflects all decisions made to date

---

## 1. What We're Building

A web platform that lets players browse futsal clubs, book hourly court sessions, form teams, and find opponent teams to play against. Club owners manage their availability and bookings through a dashboard. The platform takes a configurable cut per booking and charges optional fees for team creation, matchmaking, and subscriptions.

Three separate apps:
- **`apps/web`** — Next.js, public-facing (players + club owners) — PWA, installable on Android/iOS
- **`apps/admin`** — Vite + React, internal staff dashboard (not a PWA)
- **`apps/api`** — NestJS backend

**App name:** Maidan (میدان — "Field/Ground" in Dari/Pashto)  
**Tagline:** "Your Game. Your Ground."

---

## 2. User Roles

| Role | Access | Notes |
|---|---|---|
| **Admin** | `apps/admin` only | Internal staff. Full platform control. |
| **Club Owner** | `apps/web` | Registers, awaits admin approval, then manages club + slots. |
| **Player** | `apps/web` | Browse clubs, book slots, teams, matchmaking. |

---

## 3. Authentication

**System: Better Auth** (session-based, cookie-based — NOT JWT/Auth0)

| Method | Who |
|---|---|
| Google OAuth | Player, Club Owner |
| Email + Password | Admin only |

- Session cookie (HttpOnly) — no Bearer tokens
- `@CurrentUser()` decorator reads `req.user` from session
- `RolesGuard` + `@Roles()` for role-based access
- `@Public()` bypasses auth on public routes
- Better Auth tables: `sessions`, `accounts`, `verifications` in Postgres

---

## 4. City Management

All 34 Afghan provincial capitals are seeded at startup (all inactive by default). Admin activates cities via dashboard.

- `Club`, `Team`: require `cityId` (required FK)
- `User`: optional `cityId`
- Validation: `CitiesService.assertCityActive(cityId)` — throws `BadRequestException` if city is inactive
- `GET /cities` — public endpoint, returns active cities only (for dropdowns)
- `GET /cities/admin/all` — admin only, returns all

---

## 5. Club Management

### 5.1 Registration Flow

1. Club owner submits `ClubRegistrationRequest` (not a Club directly)
2. Request status: `PENDING`
3. Admin reviews → approves or rejects
4. On approval: admin sets per-club revenue config (cut type, cut value, approval mode, optional registration fee)
5. Club record created only after approval (and after registration fee paid if required)

**Per-club revenue config (set by admin at approval, editable anytime):**

| Field | Type | Default |
|---|---|---|
| `cutType` | `PERCENTAGE` \| `FLAT` | `PERCENTAGE` |
| `cutValue` | Decimal | `0` |
| `cutActive` | Boolean | `false` |
| `bookingApprovalMode` | `AUTO` \| `MANUAL` | `AUTO` |

### 5.2 Booking Approval Modes

**AUTO:** User books → slot locked → payment required → BOOKED

**MANUAL:** User books → PENDING_APPROVAL → club owner approves or rejects → if approved, user pays → BOOKED. If rejected, slot returns to AVAILABLE.

### 5.3 Slot Management

Club owner activates hourly slots per day. Slot fields:
- `priceAfn` — set by club owner per slot
- `depositPercent` — set by club owner per slot (0 = full payment required)
- `status`: `AVAILABLE`, `LOCKED`, `BOOKED`, `INACTIVE`

Auto-release: BullMQ cron every 5 minutes sets `BOOKED` slots to `AVAILABLE` if `endUtc < now()`

Manual availability: Club owner can mark a slot unavailable manually (for walk-in / phone bookings outside the platform). Platform auto-marks it unavailable on any platform booking.

---

## 6. Revenue System

### 6.1 Two Revenue Tracks Per Booking

**Track 1 — Club Cut (per-club agreement, admin-set):**
- Stored on `Club` record (not global config)
- Admin sets at approval, can edit anytime via `PATCH /admin/clubs/:id/cut`
- Changes apply to future bookings only — historical snapshots preserved

**Track 2 — User Fee (global, admin-set):**
- `user_fee_type`: `PERCENTAGE` | `FLAT`
- `user_fee_value`: Decimal
- `user_fee_active`: Boolean toggle
- Applies to all non-PRO users on every booking

Both tracks have independent toggles. Off by default (early growth = free).

### 6.2 Three Payment Flows

**Flow 1 — Full Online:**
User pays full slot price + user fee via gateway → platform takes club cut → sends remainder to club

**Flow 2 — Deposit Online:**
User pays `depositPercent` of slot price + user fee → platform takes club cut from deposit → rest paid by user at venue (platform not involved)

**Flow 3 — In-Person (booked through platform):**
User books, pays nothing online → club collects full amount at venue → club also collects platform user fee from user on platform's behalf → club owes platform: club cut + user fee → added to AR ledger per club

### 6.3 AR Ledger (per club)

Tracks money owed to platform for in-person bookings.

Two tables: `club_ar_entries` (one per in-person booking) + `club_ar_payments` (one per admin payment recorded)

Admin dashboard: view balance, record partial/full payments, entries settled when remaining = 0

### 6.4 Team Creation Fee

- Flat fee only
- Toggle: `team_creation_fee_active`
- Amount: `team_creation_fee_afn`
- PRO subscribers: free
- Non-PRO + toggle on: must pay before team is created

### 6.5 Matchmaking Fee

- Flat fee only, per match request sent
- Toggle: `matchmaking_fee_active`
- Amount: `matchmaking_fee_afn`
- PRO subscribers: free
- Non-refundable if target team rejects

### 6.6 Club Registration Fee

- No global toggle — admin decides per-request at approval time
- Admin sets `registrationFeeRequired` + `registrationFeeAfn` when approving
- Club record not created until fee paid (if required)
- No subscription bypass — this is a club-owner agreement

### 6.7 Subscriptions (PRO Tier)

Single tier only (no PLUS). Monthly. No auto-renewal.

| Setting | Owner | Detail |
|---|---|---|
| `subscription_price_afn` | Admin dashboard | Monthly price, editable anytime |
| Duration | Fixed | 30 days |
| Expiry | Immediate | No grace period |
| Renewal | Manual | User re-subscribes each month |

**What PRO unlocks:**
- User fee waived on all bookings (online and in-person)
- Team creation free
- Matchmaking free
- No user fee notification sent to club owner for in-person bookings

**What PRO does NOT change:**
- Club cut still applies (platform always takes its cut from the club)

Admin can grant/revoke subscriptions manually per user.

---

## 7. Platform Config Keys (Current)

| Key | Default | Description |
|---|---|---|
| `user_fee_type` | `FLAT` | `FLAT` or `PERCENTAGE` |
| `user_fee_value` | `0` | AFN or % |
| `user_fee_active` | `false` | Toggle user fee |
| `online_payment_active` | `true` | Toggle HesabPay/ePay |
| `team_creation_fee_afn` | `200` | Flat fee to create team |
| `team_creation_fee_active` | `false` | Toggle team creation fee |
| `matchmaking_fee_afn` | `100` | Flat fee per match request |
| `matchmaking_fee_active` | `false` | Toggle matchmaking fee |
| `subscription_price_afn` | `500` | Monthly PRO price |
| `subscription_active` | `false` | Toggle subscriptions available |
| `user_profile_image_upload` | `false` | Toggle profile image upload |

All cached in Redis (60s TTL). Never hardcoded anywhere.

---

## 8. Booking System (Full Flow)

### 8.1 Player Booking Flow

1. Browse clubs → select date → see hourly slots
2. Click slot → Redis lock acquired (`slot:lock:{slotId}`, 5-min TTL via SETNX)
3. If club is MANUAL mode → request sent to club owner for approval first
4. If AUTO mode (or after MANUAL approval) → user selects payment method
5. Online payment → gateway → callback → PAID → slot BOOKED
6. In-person → slot reserved → user pays at venue → club owner confirms → slot BOOKED → AR entry created

### 8.2 Cancellation

- Player, club owner, or admin can cancel
- Online payment: club portion refunded; platform cut non-refundable
- All parties notified

---

## 9. Team Builder

- Create team → city required → `team_creation_fee` checked via `FeatureGateService`
- Creator auto-added as first member (ACCEPTED)
- Max 10 accepted members
- Any accepted member can invite others (inviting is free — no gate)
- Team availability toggle: `AVAILABLE` | `UNAVAILABLE`
- Only AVAILABLE teams shown in matchmaking
- Admin can block/unblock teams

---

## 10. Matchmaking Hub

1. Team marked AVAILABLE
2. Open hub → see all AVAILABLE teams (excluding own)
3. Send match request → `matchmaking_fee` checked via `FeatureGateService`
4. Target team accepts/rejects
5. On accept: chat room created, both teams set to UNAVAILABLE, all other pending requests cancelled

---

## 11. Team Chat

- One chat per accepted match request
- Socket.io rooms — session cookie auth on handshake
- Messages stored in Postgres
- Only members of the two matched teams can access
- No direct player-to-club messaging

---

## 12. Notifications

All notifications are event-driven (EventEmitter2 → listeners → FCM/SSE/SMS).

| Channel | When |
|---|---|
| In-app SSE | Always — real-time bell icon |
| FCM push | Background — when user not on site |
| SMS | Critical only — booking confirmed, club approval |

**NotificationType enum includes (current):**
CLUB_REGISTRATION_REQUESTED, CLUB_APPROVED, CLUB_REJECTED, CLUB_BLOCKED, CLUB_UNBLOCKED, BOOKING_CONFIRMED, BOOKING_INPERSON_PENDING, BOOKING_INPERSON_CONFIRMED, BOOKING_CANCELLED, BOOKING_APPROVAL_REQUESTED, BOOKING_APPROVED, BOOKING_INPERSON_FEE_NOTICE, AR_PAYMENT_RECEIVED, TEAM_INVITE_SENT, TEAM_INVITE_ACCEPTED, TEAM_INVITE_REJECTED, TEAM_BLOCKED, TEAM_UNBLOCKED, MATCH_REQUEST_SENT, MATCH_REQUEST_ACCEPTED, MATCH_REQUEST_REJECTED, USER_BLOCKED, USER_UNBLOCKED

---

## 13. Admin Dashboard (`apps/admin`)

Vite + React. Internal staff only.

**Capabilities:**
- Users: view all, block/unblock, grant/revoke subscription
- Clubs: view all, approve registration (with cut config + optional fee), reject, block/unblock, edit cut config, view/manage AR ledger per club
- Teams: view all, block/unblock
- Bookings: view all with payment status and fee breakdown
- Payments/AR: revenue overview, AR entries per club, record payments
- Config: manage all `platform_config` keys including all revenue v2 keys
- Subscriptions: view subscriptions per user, manually grant/revoke

---

## 14. Shared Utility Reference

### Backend — use these, never reinvent inline

| Helper / Service | Location | Use for |
|---|---|---|
| `handlePrismaError()` | `utils/db.helper.ts` | Every Prisma catch block |
| `toDecimal()` | `utils/money.helper.ts` | Converting any number to Prisma.Decimal |
| `calculateFee()` | `utils/money.helper.ts` | Flat or % fee on a base amount |
| `calculateDeposit()` | `utils/money.helper.ts` | Deposit amount from price + percent |
| `assertFound()` | `utils/status.helper.ts` | Null check → NotFoundException |
| `assertClubApproved()` | `utils/status.helper.ts` | Check club is APPROVED |
| `assertClubNotBlocked()` | `utils/status.helper.ts` | Check club is not BLOCKED |
| `assertUserActive()` | `utils/status.helper.ts` | Check user not BLOCKED |
| `assertTeamActive()` | `utils/status.helper.ts` | Check team not BLOCKED |
| `assertSlotAvailable()` | `utils/status.helper.ts` | Check slot is AVAILABLE |
| `assertBookingPending()` | `utils/status.helper.ts` | Check booking is PENDING |
| `assertOwnership()` | `utils/ownership.helper.ts` | ownerId === userId check |
| `assertOneOf()` | `utils/ownership.helper.ts` | userId in allowedIds check |
| `assertImageLimit()` | `utils/image.helper.ts` | Max images check |
| `removeImage()` | `utils/image.helper.ts` | Remove URL from images array |
| `assertValidImageFile()` | `utils/image.helper.ts` | File type + size check |
| `localSlotToUtc()` | `utils/slot.helper.ts` | Client local date+hour → UTC |
| `isSlotInPast()` | `utils/slot.helper.ts` | Is slot time in the past |
| `slotUtcToLabel()` | `utils/slot.helper.ts` | UTC → Kabul local time string |
| `toPostgresDate()` | `utils/slot.helper.ts` | Date → YYYY-MM-DD string |
| `parsePagination()` | `utils/pagination.helper.ts` | Clamp limit/offset |
| `FeeCalculatorService` | `fee-calculator/` | PRO check, user fee, club cut, online payment toggle |
| `ArLedgerService` | `ar-ledger/` | Create AR entry, record payment, get balance |
| `FeatureGateService` | `feature-gate/` | Team creation + matchmaking gate check |

### Frontend — use these, never write inline

| Helper | Location | Use for |
|---|---|---|
| `formatAfghanTime(date)` | `shared/utils/afghan-time.ts` | Time-only display in Kabul tz |
| `formatAfghanDate(date)` | `shared/utils/afghan-time.ts` | Full date+time display in Kabul tz |
| `getAfghanDateString()` | `shared/utils/afghan-time.ts` | Today as YYYY-MM-DD in Kabul tz |

---

## 15. Database Schema Overview

All primary keys are UUIDs. All tables have `createdAt`/`updatedAt`. Soft deletes only (status enums). All money is `Decimal` in AFN.

**Core models:** User, Session, Account, Verification, City, Club, ClubRegistrationRequest, Slot, Booking, ClubArEntry, ClubArPayment, Team, TeamMember, MatchRequest, ChatMessage, Notification, Subscription, PlatformConfig

**Key enums:** Role, UserStatus, ClubStatus, ClubRegistrationStatus, ClubCutType, BookingApprovalMode, SlotStatus, PaymentMethod, PaymentStatus, UserFeeType, TeamStatus, TeamAvailability, MemberStatus, MatchStatus, NotificationType, SubscriptionTier (PRO only), SubscriptionStatus

---

## 16. Environment Variables

```env
# App
NODE_ENV=development
PORT=3000
API_BASE_URL=http://localhost:3000
PLATFORM_TIMEZONE=Asia/Kabul
FRONTEND_URL=http://localhost:3001
ADMIN_URL=http://localhost:3002

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/futsal

# Redis
REDIS_URL=redis://localhost:6379

# Auth (Better Auth — session-based, no JWT)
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

## 17. Out of Scope (v1)

- Native mobile app (web is PWA)
- Rating/review system
- Recurring/subscription bookings (booking subscriptions — not to be confused with PRO sub)
- Internal team chat (matched teams only)
- Player-to-club-owner direct messaging
- Automatic payment split disbursement to clubs
- Cross-city matchmaking (same-city only in v1)
