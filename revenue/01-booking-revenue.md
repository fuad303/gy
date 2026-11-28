# Revenue Model — Booking System

**Status:** Agreed  
**Scope:** All revenue generated through slot bookings — from both the club side and the user side.

---

## 1. Two Revenue Tracks Per Booking

Every booking through the platform has two independent revenue tracks:

| Track | Who pays | Who configures | Scope |
|---|---|---|---|
| **Club cut** | Club owner pays platform | Admin, per club | Per club agreement |
| **User fee** | Player pays platform | Admin, global | All non-subscribed users |

Both tracks have independent toggles. Either or both can be off (early growth phase = no fees at all).

---

## 2. Club Cut (Per-Club Agreement)

### Configuration
Set by admin at club approval time. Stored on the Club record (not in global PlatformConfig).

| Field | Options |
|---|---|
| `cutType` | `PERCENTAGE` \| `FLAT` |
| `cutValue` | X% or X AFN |
| `cutActive` | `true` \| `false` (toggle) |
| `bookingApprovalMode` | `AUTO` \| `MANUAL` |

- Admin can edit any of these at any time after approval
- Changes apply to future bookings only — historical bookings retain their snapshot values
- No notification sent to club owner when admin edits the cut

### How the Cut Is Taken

**Online payment:**
- Platform receives the full payment via gateway
- Platform takes its cut, sends remainder to club
- Cut is calculated on the amount actually paid online (deposit or full — see Section 4)

**In-person payment (booked through platform):**
- Club collects full slot price from user at venue
- Club owes the platform its cut → added to AR ledger
- Admin visits club, collects money, marks it in the dashboard (partial or full)

---

## 3. User Fee (Global)

### Configuration
Set by admin in the platform config. Applies to all non-subscribed users on every booking.

| Field | Options |
|---|---|
| `userFeeType` | `PERCENTAGE` \| `FLAT` |
| `userFeeValue` | X% or X AFN |
| `userFeeActive` | `true` \| `false` (toggle) |

### How the Fee Is Charged

**Online payment:**
- User pays: slot price (or deposit) + platform user fee
- Platform retains the user fee portion

**In-person payment (booked through platform):**
- Club owner is notified: "Collect X AFN platform fee from this user"
- This amount is added to the club's AR ledger (club owes it to the platform)
- Subscribed (PRO) users: no user fee, no notification sent to club owner

---

## 4. Payment Methods

Controlled globally by admin. Club owners cannot change this.

| Method | Description |
|---|---|
| **Online** | HesabPay or ePay — toggleable by admin |
| **In-person** | User pays at venue — always available for platform bookings |

> **Note:** If a user books outside the platform entirely (calls the club directly, walks in), the platform has zero involvement. The club owner must manually mark that slot as unavailable in their dashboard.

---

## 5. Slot & Deposit Configuration (Club Owner Controlled)

Slot configs are owned by the club owner, set per slot per day. Completely independent from club configs.

| Field | Who sets it | Scope |
|---|---|---|
| `priceAfn` | Club owner | Per slot, per day/hour |
| `depositPercent` | Club owner | Per slot, per day |
| `isAvailable` | Club owner (manual) or platform (automatic on booking) | Per slot |

### Slot Pricing Flexibility
Club owners have full flexibility to set any price for any slot at any hour on any day. Examples:
- Weekday daytime: 300 AFN
- Weekday evening: 400 AFN
- Fridays / Eid: 500 AFN

### Deposit
- Club owner sets a deposit % per slot (e.g. 10%, 20%)
- This is the amount the user pays upfront before the game
- The rest is paid at the venue — platform has no involvement in the remainder

---

## 6. Three Booking + Payment Flows

### Flow 1 — Full Online Payment

```
User selects slot → pays full slot price + user fee online
→ Platform takes club cut from full amount
→ Platform retains user fee
→ Remainder sent to club
→ Slot marked BOOKED automatically
```

### Flow 2 — Deposit Online

```
User selects slot → pays deposit % of slot price + user fee online
→ Platform takes club cut from deposit amount only
→ Platform retains user fee
→ Remainder (90%+) paid by user directly to club at venue
→ Platform has no involvement in remainder
→ Slot marked BOOKED after deposit payment
```

**Example:** Slot = 1000 AFN, deposit = 10% = 100 AFN, club cut = flat 50 AFN, user fee = flat 5 AFN
- User pays online: 100 + 5 = **105 AFN**
- Platform takes: 50 (club cut) + 5 (user fee) = **55 AFN**
- Club receives from deposit: 100 - 50 = **50 AFN**
- User pays club at venue: **900 AFN** (platform not involved)

### Flow 3 — In-Person Payment (booked through platform)

```
User selects slot on platform → chooses in-person payment
→ Slot locked/pending
→ Club owner notified (if user fee active): "Collect X AFN platform fee from this user"
→ User goes to club, pays full slot price + platform user fee in cash
→ Club owner confirms payment in dashboard → slot marked BOOKED
→ Club owes platform: club cut + user fee collected → added to AR ledger
```

**Subscribed (PRO) user — in-person:**
```
Same flow BUT:
→ No user fee charged
→ No notification to club owner about platform fee
→ Only club cut goes into AR ledger
```

---

## 7. Booking Approval Modes

### AUTO mode
```
User requests booking → slot immediately LOCKED → payment required → slot BOOKED on payment
```

### MANUAL mode
```
User requests booking → slot enters PENDING state
→ Club owner reviews: APPROVE or REJECT
  If REJECT → slot returns to AVAILABLE, user notified
  If APPROVE → user notified → user completes payment (online or in-person)
    → slot BOOKED on payment confirmation
```

---

## 8. Accounts Receivable (AR) Ledger — Per Club

Tracks all money the platform is owed from each club for in-person bookings.

### Per Entry (per offline booking)
| Field | Description |
|---|---|
| `bookingId` | Reference to the booking |
| `clubCutAfn` | Platform cut owed by club (from club cut config) |
| `userFeeAfn` | Platform user fee the club collected on platform's behalf |
| `totalOwedAfn` | `clubCutAfn + userFeeAfn` |
| `paidAfn` | Amount paid so far against this entry |
| `remainingAfn` | `totalOwedAfn - paidAfn` |
| `settledAt` | Timestamp when remaining hits zero |

### Admin AR Dashboard (per club)
- View all unsettled entries with breakdown
- Mark partial payment → reduces `paidAfn`, recalculates `remainingAfn`
- Mark full payment → entry settled
- Club-level summary: total owed across all unsettled entries
- When `clubFeeActive = false` AND `userFeeActive = false` → no AR entries created

---

## 9. Subscription (PRO Tier)

Single tier. Users who subscribe get all features with no platform fees.

| Setting | Owner | Detail |
|---|---|---|
| `subscriptionPriceAfn` | Admin (dashboard) | Monthly price, editable anytime |
| Duration | Fixed | 1 month |
| Expiry | Immediate | No grace period — benefits stop on expiry date |

### What PRO unlocks
- No user fee on any booking (online or in-person)
- No notification to club owner to collect user fee for in-person bookings
- Free team creation
- Free matchmaking (send match requests)
- Free team chat

### What PRO does NOT change
- Club cut still applies — platform always takes its agreed cut from the club regardless of whether the booking user is subscribed or not

---

## 10. Slot Availability Rules

| Scenario | Who marks unavailable | How |
|---|---|---|
| Booked through platform | Platform | Automatically on booking confirmation |
| Booked outside platform (walk-in, phone) | Club owner | Manually in their dashboard |
| Time period expires | Platform | Automatically — system resets slot to available after end time passes |

---

## 11. Configuration Summary

### Club-level config (admin-owned, per club)
```
cutType:              PERCENTAGE | FLAT
cutValue:             Decimal (AFN or %)
cutActive:            Boolean
bookingApprovalMode:  AUTO | MANUAL
```

### Global platform config (admin-owned)
```
userFeeType:          PERCENTAGE | FLAT
userFeeValue:         Decimal (AFN or %)
userFeeActive:        Boolean
onlinePaymentActive:  Boolean  (toggles HesabPay/ePay availability)
subscriptionPrice:    Decimal (AFN/month)
```

### Slot config (club-owner-owned, per slot per day)
```
priceAfn:             Decimal
depositPercent:       Decimal (0 = full payment required)
isAvailable:          Boolean
```
