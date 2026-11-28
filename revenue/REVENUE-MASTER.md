# Revenue Model — Master Document

**Status:** Agreed  
**Last updated:** 2026-07-08  
**Scope:** All revenue streams on the Futsal Platform.

This document is the single source of truth for all monetization decisions.
Individual detailed specs are in the same `/revenue/` folder.

---

## Revenue Streams Overview

| # | Stream | Who pays | Configurable by | Default |
|---|---|---|---|---|
| 1 | Booking — club cut | Club owner | Admin, per club | OFF |
| 2 | Booking — user fee | Player | Admin, global | OFF |
| 3 | Team creation fee | Player | Admin, global | OFF |
| 4 | Matchmaking fee | Player | Admin, global | OFF |
| 5 | Club registration fee | Club owner | Admin, per request | OFF |
| 6 | Subscription (PRO) | Player | Admin, global price | OFF |

All revenue is in **AFN (Afghan Afghani)**. All monetary DB fields use `Decimal` — never `Float`.  
All toggles default to **OFF** — early growth phase runs with zero fees.

---

## 1. Booking — Club Cut

> Full details: `01-booking-revenue.md`

- Per-club agreement set by admin at approval time
- Type: `PERCENTAGE` or `FLAT`
- Applies to the amount actually paid online (deposit or full)
- Offline bookings: club owes the cut → AR ledger
- Toggle: per club (`cutActive` on Club record)
- Editable by admin at any time — future bookings only

---

## 2. Booking — User Fee

> Full details: `01-booking-revenue.md`

- Global setting, applies to all non-subscribed users
- Type: `PERCENTAGE` or `FLAT`
- Online: charged on top of slot price/deposit via gateway
- Offline: club owner collects it from user on platform's behalf → AR ledger
- PRO subscribers: fully waived, no notification to club
- Toggle: `userFeeActive` (global)

---

## 3. Team Creation Fee

> Full details: `02-team-creation-fee.md`

- Flat fee only
- Charged to non-subscribed users when creating a team
- PRO subscribers: free
- Toggle: `teamCreationFeeActive` (global)

---

## 4. Matchmaking Fee

> Full details: `03-matchmaking-fee.md`

- Flat fee only, per match request sent
- Charged to non-subscribed users
- PRO subscribers: free for the duration of their subscription
- Non-refundable even if request is rejected
- Toggle: `matchmakingFeeActive` (global)

---

## 5. Club Registration Fee

> Full details: `04-club-registration-fee.md`

- No global toggle — decided per registration request at admin approval time
- Admin sets: fee required yes/no, and amount
- Applies to any club (1st, 2nd+) — admin decides per case
- No subscription bypass (this is a club-owner fee, not user/player)
- Club record only created after fee is paid (if required)

---

## 6. Subscriptions (PRO)

> Full details: `05-subscriptions.md`

- Single tier: PRO
- 1 month, no grace period, no auto-renewal in v1
- Price set by admin in dashboard
- Waives: booking user fee, team creation fee, matchmaking fee
- Does NOT waive: club cut (platform always takes its cut from the club)
- Toggle: `subscriptionActive` (global — when off, cannot be purchased)

---

## AR Ledger (Accounts Receivable — Per Club)

Tracks all money owed to the platform from clubs for in-person bookings.

Each entry records:
- `clubCutAfn` — platform cut owed by club
- `userFeeAfn` — platform user fee the club collected from the user
- `totalOwedAfn` — sum of above
- `paidAfn` — amount paid so far
- `remainingAfn` — outstanding balance

Admin dashboard shows per-club AR with partial payment support.  
Entry is only created if the relevant fee toggle is active at the time of booking.

---

## Payment Gateways

| Gateway | Status |
|---|---|
| HesabPay | Integrated (stub — awaiting API credentials) |
| ePay | Integrated (stub — awaiting API credentials) |

Online payment toggle is controlled by admin. When off, only in-person payment is available for platform bookings.

---

## Booking Payment Flows Summary

| Flow | User pays online | Platform cut | Remainder |
|---|---|---|---|
| Full online | Slot price + user fee | Club cut + user fee | Club receives via gateway split |
| Deposit online | Deposit % + user fee | Club cut from deposit + user fee | Rest paid at venue, platform not involved |
| In-person (via platform) | Nothing online | Added to AR ledger | Club collects everything at venue |

---

## Global Platform Config Keys (summary)

```
# User fee
userFeeType:              PERCENTAGE | FLAT
userFeeValue:             Decimal
userFeeActive:            Boolean

# Team creation
teamCreationFeeAfn:       Decimal
teamCreationFeeActive:    Boolean

# Matchmaking
matchmakingFeeAfn:        Decimal
matchmakingFeeActive:     Boolean

# Subscription
subscriptionPriceAfn:     Decimal
subscriptionActive:       Boolean

# Online payment
onlinePaymentActive:      Boolean
```

## Per-Club Config Keys (on Club record)

```
cutType:              PERCENTAGE | FLAT
cutValue:             Decimal
cutActive:            Boolean
bookingApprovalMode:  AUTO | MANUAL
```

## Per-Slot Config Keys (on Slot record, club-owner set)

```
priceAfn:             Decimal
depositPercent:       Decimal  (0 = full payment required upfront)
isAvailable:          Boolean
```
