# Revenue System — Implementation Plan

**Purpose:** Phased implementation guide for all revenue streams.  
**Rule:** Agents MUST use the centralized helpers/services listed below.  
Never rewrite fee calculation, subscription checks, or AR ledger logic inline.

---

## ⚠️ Golden Rule for Agents

Before writing any fee, subscription, or AR logic in a service, check these first:

| What you need | Where it lives |
|---|---|
| Calculate a fee (flat or %) | `money.helper.ts → calculateFee()` |
| Calculate a deposit amount | `money.helper.ts → calculateDeposit()` |
| Check if user is PRO subscriber | `FeeCalculatorService.isProSubscriber()` |
| Calculate club cut | `FeeCalculatorService.calculateClubCut()` |
| Calculate user fee (with subscription check) | `FeeCalculatorService.calculateUserFee()` |
| Check online payment toggle | `FeeCalculatorService.isOnlinePaymentEnabled()` |
| Create offline AR entry | `ArLedgerService.createEntry()` |
| Record an AR payment | `ArLedgerService.recordPayment()` |
| Get club AR balance | `ArLedgerService.getBalance()` |
| Assert slot available | `status.helper.ts → assertSlotAvailable()` |
| Assert booking is pending | `status.helper.ts → assertBookingPending()` |

---


## Phase 1 — Database Schema Changes

### 1.1 New Enums (enums.prisma)

Add to `enums.prisma`:

```prisma
enum ClubCutType {
  PERCENTAGE
  FLAT
}

enum BookingApprovalMode {
  AUTO
  MANUAL
}

enum UserFeeType {
  PERCENTAGE
  FLAT
}
```

### 1.2 Club Model (club.prisma)

Add these fields to the existing `Club` model:

```prisma
// Platform cut configuration — set by admin at approval, editable anytime
cutType            ClubCutType          @default(PERCENTAGE) @map("cut_type")
cutValue           Decimal              @default(0) @map("cut_value") @db.Decimal(10, 2)
cutActive          Boolean              @default(false) @map("cut_active")
bookingApprovalMode BookingApprovalMode @default(AUTO) @map("booking_approval_mode")

// Relations (add at bottom of Club model)
arEntries    ClubArEntry[]
arPayments   ClubArPayment[]
```


### 1.3 Booking Model (booking.prisma)

Replace the single `platformCutPercent` snapshot with a richer snapshot block:

```prisma
// Replace:
//   platformCutPercent Decimal ...
// With:

// Club cut snapshot (values at time of booking — never change retroactively)
clubCutType        ClubCutType @default(PERCENTAGE) @map("club_cut_type")
clubCutValue       Decimal     @default(0)          @map("club_cut_value")    @db.Decimal(10, 2)

// User fee snapshot
userFeeType        UserFeeType @default(FLAT)       @map("user_fee_type")
userFeeValue       Decimal     @default(0)          @map("user_fee_value")    @db.Decimal(10, 2)
userFeeAfn         Decimal     @default(0)          @map("user_fee_afn")      @db.Decimal(10, 2)

// Deposit mode snapshot
isDepositPayment   Boolean     @default(false)      @map("is_deposit_payment")
depositPercent     Decimal     @default(0)          @map("deposit_percent")   @db.Decimal(5, 2)
amountPaidOnline   Decimal     @default(0)          @map("amount_paid_online") @db.Decimal(10, 2)

// AR linkage — null for online bookings
arEntryId          String?     @unique @map("ar_entry_id") @db.Uuid
arEntry            ClubArEntry? @relation(fields: [arEntryId], references: [id])
```


### 1.4 Slot Model (slot.prisma)

Add deposit field to existing Slot model:

```prisma
// Deposit % for this specific slot (0 = full payment required upfront)
depositPercent  Decimal  @default(0) @map("deposit_percent") @db.Decimal(5, 2)
```

### 1.5 New File: ar-ledger.prisma

Create `apps/api/prisma/schema/ar-ledger.prisma`:

```prisma
// Accounts Receivable Ledger
//
// Design decisions:
//  - One entry per in-person booking. Tracks what platform is owed per booking.
//  - Separate payments table allows partial payments against club's total balance.
//  - paidAfn is a running total updated on each payment recorded.
//  - settledAt is set when remainingAfn hits zero.
//  - Both club cut and user fee collected by club on platform's behalf are tracked.

model ClubArEntry {
  id             String    @id @default(uuid()) @db.Uuid
  clubId         String    @map("club_id") @db.Uuid
  bookingId      String    @unique @map("booking_id") @db.Uuid

  clubCutAfn     Decimal   @map("club_cut_afn")    @db.Decimal(10, 2)
  userFeeAfn     Decimal   @map("user_fee_afn")    @db.Decimal(10, 2)
  totalOwedAfn   Decimal   @map("total_owed_afn")  @db.Decimal(10, 2)
  paidAfn        Decimal   @default(0) @map("paid_afn") @db.Decimal(10, 2)
  remainingAfn   Decimal   @map("remaining_afn")   @db.Decimal(10, 2)

  settledAt      DateTime? @map("settled_at")

  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt      @map("updated_at")

  club           Club      @relation(fields: [clubId],    references: [id])
  booking        Booking   @relation(fields: [bookingId], references: [id])

  @@index([clubId])
  @@index([settledAt])
  @@map("club_ar_entries")
}

model ClubArPayment {
  id            String   @id @default(uuid()) @db.Uuid
  clubId        String   @map("club_id") @db.Uuid
  amountAfn     Decimal  @map("amount_afn") @db.Decimal(10, 2)
  recordedById  String   @map("recorded_by_id") @db.Uuid
  note          String?

  createdAt     DateTime @default(now()) @map("created_at")

  club          Club     @relation(fields: [clubId],       references: [id])
  recordedBy    User     @relation("ArPaymentRecorder", fields: [recordedById], references: [id])

  @@index([clubId])
  @@map("club_ar_payments")
}
```


### 1.6 PlatformConfig Keys to Add/Update

Run upserts in the seed or a migration script for these new keys:

| Key | Default Value | isActive | Notes |
|---|---|---|---|
| `user_fee_type` | `FLAT` | false | `FLAT` or `PERCENTAGE` |
| `user_fee_value` | `0` | false | AFN or % |
| `user_fee_active` | (use isActive field) | false | Toggle |
| `online_payment_active` | (use isActive field) | true | Toggle HesabPay/ePay |
| `subscription_price_afn` | `500` | false | Monthly PRO price |

Remove or repurpose (no longer used with the new per-club model):
- `booking_cut_percent` → replaced by per-club `cutValue` on Club record
- `booking_cut_active` → replaced by per-club `cutActive` on Club record

### 1.7 Subscription Model (subscription.prisma)

- Remove `SubscriptionTier.PLUS` from the enum — only `PRO` exists now
- Remove `autoRenew` field (no auto-renewal in v1, simplify the model)

```prisma
// Updated enum in enums.prisma:
enum SubscriptionTier {
  PRO   // only tier
}
```

---

## Phase 2 — Shared Helpers & Services

These must be built before any service modifications. All later phases depend on them.

### 2.1 Extend money.helper.ts

Add to `apps/api/src/utils/money.helper.ts`:

```typescript
/**
 * Calculate a fee from a base amount given a fee type and value.
 * Use for both club cut and user fee calculations.
 *
 * @example
 * // Flat: slot = 1000 AFN, fee = 50 AFN → returns 50
 * calculateFee(toDecimal(1000), 'FLAT', toDecimal(50))
 *
 * // Percentage: slot = 1000 AFN, fee = 5% → returns 50
 * calculateFee(toDecimal(1000), 'PERCENTAGE', toDecimal(5))
 */
export function calculateFee(
  baseAfn: Prisma.Decimal,
  feeType: 'FLAT' | 'PERCENTAGE',
  feeValue: Prisma.Decimal,
): Prisma.Decimal {
  if (feeType === 'FLAT') return feeValue;
  return baseAfn.mul(feeValue).div(100).toDecimalPlaces(2);
}

/**
 * Calculate the deposit amount from a full slot price and deposit percentage.
 *
 * @example
 * calculateDeposit(toDecimal(1000), toDecimal(10)) // → 100
 */
export function calculateDeposit(
  priceAfn: Prisma.Decimal,
  depositPercent: Prisma.Decimal,
): Prisma.Decimal {
  return priceAfn.mul(depositPercent).div(100).toDecimalPlaces(2);
}
```


### 2.2 Extend status.helper.ts

Add to `apps/api/src/utils/status.helper.ts`:

```typescript
import type { SlotStatus, PaymentStatus } from '../generated/prisma/client.js';

/**
 * Throws BadRequestException if the slot is not AVAILABLE.
 * Use at the top of any booking creation flow.
 */
export function assertSlotAvailable(slot: { status: SlotStatus; id: string }): void {
  if (slot.status !== 'AVAILABLE') {
    throw new BadRequestException(
      `Slot ${slot.id} is not available (current status: ${slot.status})`,
    );
  }
}

/**
 * Throws BadRequestException if the booking payment status is not PENDING.
 * Use before confirming an in-person payment or running the approval flow.
 */
export function assertBookingPending(booking: { paymentStatus: PaymentStatus; id: string }): void {
  if (booking.paymentStatus !== 'PENDING') {
    throw new BadRequestException(
      `Booking ${booking.id} cannot be acted on (status: ${booking.paymentStatus})`,
    );
  }
}
```


### 2.3 New Service: FeeCalculatorService

Create `apps/api/src/fee-calculator/fee-calculator.service.ts`.  
This is an injectable NestJS service (not a plain helper) because it reads
live state from PlatformConfigService and SubscriptionsService.

```
fee-calculator/
├── fee-calculator.module.ts
└── fee-calculator.service.ts
```

Interface:

```typescript
@Injectable()
export class FeeCalculatorService {
  constructor(
    private readonly platformConfig: PlatformConfigService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  /**
   * Returns true if the user has an active PRO subscription.
   * Single source of truth — all services call this, never inline.
   */
  async isProSubscriber(userId: string): Promise<boolean>

  /**
   * Calculate the user platform fee for a booking.
   * Returns zero (waived) if:
   *   - userFeeActive = false, OR
   *   - user is an active PRO subscriber
   *
   * @returns { feeAfn, waived }
   */
  async calculateUserFee(
    userId: string,
    baseAmountAfn: Prisma.Decimal,
  ): Promise<{ feeAfn: Prisma.Decimal; waived: boolean }>

  /**
   * Calculate the platform cut owed from the club for a given booking amount.
   * Reads cutType and cutValue directly from the club record.
   * Returns zero if club.cutActive = false.
   *
   * @param club - must include { cutType, cutValue, cutActive }
   * @param amountAfn - the amount actually paid online (deposit or full)
   * @returns { cutAfn }
   */
  calculateClubCut(
    club: { cutType: ClubCutType; cutValue: Prisma.Decimal; cutActive: boolean },
    amountAfn: Prisma.Decimal,
  ): { cutAfn: Prisma.Decimal }

  /**
   * Returns true if online payment (HesabPay / ePay) is currently enabled.
   * Reads `online_payment_active` from PlatformConfig.
   */
  async isOnlinePaymentEnabled(): Promise<boolean>
}
```

Implementation notes:
- `calculateUserFee` calls `calculateFee()` from `money.helper.ts` — no inline math
- `calculateClubCut` calls `calculateFee()` from `money.helper.ts` — no inline math
- `isProSubscriber` calls `subscriptionsService.hasActiveTier(userId, 'PRO')`
- Wrap all platformConfig reads with the existing `PlatformConfigService` — no direct Redis or DB calls


### 2.4 New Service: ArLedgerService

Create `apps/api/src/ar-ledger/` following the standard module structure:

```
ar-ledger/
├── ar-ledger.module.ts
├── ar-ledger.service.ts
└── repo/
    ├── ar-ledger.repo.ts    # interface
    └── ar-ledger.db.ts      # Prisma implementation
```

Interface:

```typescript
@Injectable()
export class ArLedgerService {
  /**
   * Create an AR entry for an in-person booking.
   * Called by BookingsService after an in-person booking is confirmed.
   *
   * totalOwedAfn = clubCutAfn + userFeeAfn
   * remainingAfn = totalOwedAfn (starts unpaid)
   */
  async createEntry(
    clubId: string,
    bookingId: string,
    clubCutAfn: Prisma.Decimal,
    userFeeAfn: Prisma.Decimal,
  ): Promise<ClubArEntry>

  /**
   * Record a payment (partial or full) against a club's AR balance.
   * Updates paidAfn on all unsettled entries oldest-first until amount exhausted.
   * Marks each entry settled when remainingAfn reaches zero.
   * Admin-only operation.
   */
  async recordPayment(
    clubId: string,
    amountAfn: Prisma.Decimal,
    adminId: string,
    note?: string,
  ): Promise<ClubArPayment>

  /**
   * Get the full AR summary for a club.
   * Returns total owed, total paid, remaining balance, and all unsettled entries.
   */
  async getBalance(clubId: string): Promise<{
    totalOwedAfn: Prisma.Decimal;
    totalPaidAfn: Prisma.Decimal;
    remainingAfn: Prisma.Decimal;
    entries: ClubArEntry[];
  }>

  /**
   * Get all AR entries for a club (admin dashboard — full history).
   */
  async getEntries(clubId: string): Promise<ClubArEntry[]>
}
```

Rules for AR DB implementation (`ar-ledger.db.ts`):
- `recordPayment` MUST use a Prisma `$transaction` to atomically:
  1. Create the `ClubArPayment` record
  2. Update `paidAfn` / `remainingAfn` / `settledAt` on affected `ClubArEntry` rows
- Never do money arithmetic in the DB file — call `money.helper.ts` functions and pass computed values in

---

## Phase 3 — Simplify FeatureGateService

Update `apps/api/src/feature-gate/feature-gate.service.ts`:

- Remove PLUS tier logic entirely (only PRO remains)
- Remove `assertCanInvitePlayer` (inviting is free; no gate needed)
- Replace internal subscription tier check with `FeeCalculatorService.isProSubscriber()`
- Simplified public API:

```typescript
/** Assert user can create a team (fee waived for PRO) */
async assertCanCreateTeam(userId: string): Promise<void>

/** Assert user can send a match request (fee waived for PRO) */
async assertCanSendMatchRequest(userId: string): Promise<void>
```

Internal logic for both: if toggle off → allow. If toggle on → check PRO via `FeeCalculatorService.isProSubscriber()`. If not PRO → throw 402 with fee amount.


---

## Phase 4 — Clubs Module Changes

### 4.1 Club approval endpoint

When admin approves a club registration, the request body must include:

```typescript
// In clubs approval DTO (add fields):
cutType:             'PERCENTAGE' | 'FLAT'
cutValue:            number  // AFN or %
cutActive:           boolean
bookingApprovalMode: 'AUTO' | 'MANUAL'
registrationFeeRequired: boolean
registrationFeeAfn?: number  // only if registrationFeeRequired = true
```

`ClubsService.approveRegistration()` changes:
1. Validate fee fields
2. If `registrationFeeRequired = true`: set `feePaid = false`, store `feeAmountAfn`, notify club owner to pay
3. If `registrationFeeRequired = false`: create Club record immediately with cut config fields
4. Club record is created with `cutType`, `cutValue`, `cutActive`, `bookingApprovalMode` from the DTO

### 4.2 Club cut edit endpoint (admin only)

New endpoint: `PATCH /admin/clubs/:id/cut`

```typescript
// DTO:
cutType?:  'PERCENTAGE' | 'FLAT'
cutValue?: number
cutActive?: boolean
bookingApprovalMode?: 'AUTO' | 'MANUAL'
```

- Protected by `@Roles(Role.ADMIN)`
- Changes apply to future bookings only — historical snapshots on Booking records are untouched
- No notification sent to club owner

### 4.3 Club AR dashboard endpoints (admin only)

```
GET  /admin/clubs/:id/ar           → ArLedgerService.getBalance(clubId)
GET  /admin/clubs/:id/ar/entries   → ArLedgerService.getEntries(clubId)
POST /admin/clubs/:id/ar/payment   → ArLedgerService.recordPayment(clubId, amount, adminId, note)
```

All protected with `@Roles(Role.ADMIN)`.

---

## Phase 5 — Bookings Module Changes

This is the most complex phase. All fee calculation goes through shared services.

### 5.1 BookingsService.createBooking() — full rewrite of fee logic

Replace the existing `paymentsService.calculateSplit()` call with:

```typescript
// 1. Get club (must include cutType, cutValue, cutActive)
const slot = await this.slotsService.getById(dto.slotId);
// slot must now include slot.depositPercent

// 2. Determine base amount (deposit or full)
const isDeposit = slot.depositPercent.gt(0);
const baseAmountAfn = isDeposit
  ? calculateDeposit(slot.priceAfn, slot.depositPercent)   // money.helper
  : slot.priceAfn;

// 3. Calculate club cut on base amount
const { cutAfn } = this.feeCalculator.calculateClubCut(slot.club, baseAmountAfn);

// 4. Calculate user fee on base amount (waived for PRO)
const { feeAfn: userFeeAfn, waived } =
  await this.feeCalculator.calculateUserFee(playerId, baseAmountAfn);

// 5. Online payment total = baseAmountAfn + userFeeAfn
// 6. Club receives = baseAmountAfn - cutAfn
```

### 5.2 Booking record creation — snapshot all fee values

Every Booking record must snapshot:
- `clubCutType`, `clubCutValue` (from club at time of booking)
- `userFeeType`, `userFeeValue`, `userFeeAfn`
- `isDepositPayment`, `depositPercent`, `amountPaidOnline`

### 5.3 In-person booking — AR entry + notification

After in-person booking confirmed by club owner (`confirmInPerson`):
1. Call `arLedgerService.createEntry(clubId, bookingId, cutAfn, userFeeAfn)` — only if any fee > 0
2. If `userFeeAfn > 0` AND user is NOT PRO: emit `booking.inperson.fee_notice` event
   - Notification listener sends club owner: "Collect X AFN platform fee from [player name]"

### 5.4 Booking approval mode

If `club.bookingApprovalMode === 'MANUAL'`:
- New booking created with `paymentStatus = 'PENDING'` and a new `bookingStatus = 'AWAITING_APPROVAL'`
- Slot stays `AVAILABLE` (not locked yet)
- Club owner notified to approve or reject
- On approval: slot locked, user notified to pay
- On rejection: booking deleted/cancelled, user notified

This requires a new `bookingStatus` field or repurposing `paymentStatus`. Recommended: add `approvalStatus: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'` to the Booking model.


---

## Phase 6 — Teams & Matchmaking Changes

These are simpler because the fee pattern is already there — it just needs to route through `FeeCalculatorService` instead of doing it inline.

### 6.1 TeamsService.createTeam()

Replace:
```typescript
// OLD — inline platform config read + raw fee check
const feeActive = await this.platformConfig.isActive('team_creation_fee_active');
if (feeActive) { throw 402; }
```

With:
```typescript
// NEW — delegate entirely to FeatureGateService
await this.featureGate.assertCanCreateTeam(userId);
// FeatureGateService internally uses FeeCalculatorService.isProSubscriber()
```

### 6.2 MatchmakingService.sendRequest()

Replace:
```typescript
// OLD — inline platform config read + raw fee check
const feeActive = await this.platformConfig.isActive('matchmaking_fee_active');
if (feeActive) { throw 402; }
```

With:
```typescript
// NEW — delegate entirely to FeatureGateService
await this.featureGate.assertCanSendMatchRequest(userId);
```

---

## Phase 7 — Subscriptions Module Changes

### 7.1 Remove PLUS tier

- Remove `SubscriptionTier.PLUS` from `enums.prisma`
- Remove `autoRenew` field from `Subscription` model (no auto-renewal in v1)
- Update `SubscriptionsService.hasActiveTier()` — only accepts `'PRO'`
- Update subscription creation DTO — hardcode tier to `PRO`

### 7.2 Admin-set price

- `subscriptionPriceAfn` lives in `PlatformConfig` (key: `subscription_price_afn`)
- `SubscriptionsService.getPrice()` reads from `PlatformConfigService` — never hardcoded
- Admin endpoint: `PATCH /admin/config/subscription_price_afn`
- Admin can also grant/revoke subscription per user:
  - `POST /admin/users/:id/subscription` — manually create ACTIVE subscription
  - `DELETE /admin/users/:id/subscription` — set active subscription to CANCELLED

### 7.3 Expiry job

`subscription-expiry.job.ts` — update to:
- Only check `SubscriptionTier.PRO` (was checking PRO + PLUS before)
- Cron every 5 minutes, no changes to schedule

---

## Phase 8 — Notifications

No new notification types are needed for the core revenue flows — but the existing enum needs two additions:

```prisma
// Add to NotificationType in enums.prisma:
BOOKING_APPROVAL_REQUESTED       // club owner: new booking awaiting your approval
BOOKING_APPROVED                 // player: your booking was approved, please pay
BOOKING_INPERSON_FEE_NOTICE      // club owner: collect X AFN platform fee from player
AR_PAYMENT_RECEIVED              // club owner: admin recorded X AFN payment against your balance
```

Add corresponding listeners in `notifications/listeners/booking.listener.ts`.

---

## Phase 9 — Platform Config Admin Endpoints

Ensure admin can manage all config keys:

```
PATCH /admin/config/:key
```

Keys that must be manageable via this endpoint (add any missing):
- `user_fee_type`
- `user_fee_value`
- `user_fee_active`
- `online_payment_active`
- `subscription_price_afn`
- `subscriptions_active`
- `team_creation_fee_afn`
- `team_creation_fee_active`
- `matchmaking_fee_afn`
- `matchmaking_fee_active`

---

## Phase 10 — Slot Module Changes

### 10.1 Slot creation DTO

Add `depositPercent` to `CreateSlotDto`:

```typescript
@IsNumber()
@Min(0)
@Max(100)
depositPercent: number  // 0 = full payment required, 10 = 10% deposit
```

This is stored per slot, per day — no global default.

### 10.2 Slot update DTO

`depositPercent` must also be updatable:

```typescript
@IsOptional()
@IsNumber()
@Min(0)
@Max(100)
depositPercent?: number
```

---

## Phase 11 — Migration

Write a single Prisma migration covering all Phase 1 schema changes:

1. Add enums: `ClubCutType`, `BookingApprovalMode`, `UserFeeType`
2. Add columns to `clubs`
3. Add columns to `bookings` (remove `platform_cut_percent`, add new snapshot columns)
4. Add `deposit_percent` to `slots`
5. Create `club_ar_entries` table
6. Create `club_ar_payments` table
7. Seed new PlatformConfig keys with defaults

Run: `npx prisma migrate dev --name revenue_system_v2`

---

## Implementation Order

```
Phase 1  → DB schema + migration
Phase 2  → money.helper extensions + status.helper extensions + FeeCalculatorService + ArLedgerService
Phase 3  → Simplify FeatureGateService (depends on Phase 2)
Phase 4  → Clubs module (depends on Phase 1 + 2)
Phase 5  → Bookings module (depends on Phase 1 + 2 + 4)
Phase 6  → Teams + Matchmaking (depends on Phase 2 + 3)
Phase 7  → Subscriptions (depends on Phase 1)
Phase 8  → Notifications (depends on Phase 5)
Phase 9  → Platform config endpoints (depends on Phase 1)
Phase 10 → Slots module (depends on Phase 1)
Phase 11 → Migration (run after all schema changes are final)
```

Phases 1 and 2 are the hard blockers. Everything else can be parallelized after those two are done.


---

## Relationship Map

```
Club
├── cutType / cutValue / cutActive / bookingApprovalMode  (admin-set, per club)
├── ClubArEntry[]      (one per in-person booking)
└── ClubArPayment[]    (one per payment recorded by admin)

Slot
├── priceAfn           (club-owner-set, per slot per day)
└── depositPercent     (club-owner-set, per slot)

Booking
├── → Slot             (1-to-1)
├── → ClubArEntry      (1-to-1, nullable — only for in-person bookings with fees)
├── clubCutType/Value  (snapshot from club at booking time)
├── userFeeType/Value/Afn (snapshot from platform config at booking time)
├── isDepositPayment   (snapshot — true if deposit was used)
├── depositPercent     (snapshot from slot at booking time)
└── amountPaidOnline   (deposit or full, what was actually charged online)

ClubArEntry
├── → Club
├── → Booking          (unique — one entry per booking)
├── clubCutAfn         (platform's cut owed by club)
├── userFeeAfn         (user fee club collected on behalf of platform)
├── totalOwedAfn       (sum)
├── paidAfn            (running total as admin records payments)
├── remainingAfn       (totalOwedAfn - paidAfn)
└── settledAt          (set when remaining = 0)

ClubArPayment
├── → Club
├── → User (recordedBy admin)
├── amountAfn
└── note
```

---

## Notes for Agents

1. **Never calculate fees inline in a service.** Call `money.helper.ts` for math, `FeeCalculatorService` for fee decisions.
2. **Snapshots are sacred.** Once a Booking record is created, its fee snapshots never change — even if admin changes the club cut or user fee later.
3. **AR entries are append-only.** Never delete or update `clubCutAfn` / `userFeeAfn` on an entry — only update `paidAfn` / `remainingAfn` / `settledAt` when a payment is recorded.
4. **PRO subscription check has one source of truth.** Always call `FeeCalculatorService.isProSubscriber()`. Never call `subscriptionsService.hasActiveTier()` directly from a controller or service.
5. **Club cut applies even when user is PRO.** Only the user fee is waived for PRO subscribers. The club still owes its agreed cut on every booking.
6. **Deposit remainder is none of our business.** The 90%+ paid at the venue is between user and club. Platform does not track, confirm, or validate it.
7. **All money uses `Prisma.Decimal`.** Never use raw JS numbers for AFN amounts. Use `toDecimal()` from `money.helper.ts`.
