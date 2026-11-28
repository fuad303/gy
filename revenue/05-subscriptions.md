# Revenue Model — Subscriptions (PRO Tier)

**Status:** Agreed  
**Scope:** Monthly subscription that waives all user-side platform fees and unlocks all features.

---

## Rules

- **Single tier only**: PRO
- **Duration**: 1 month from payment date
- **Expiry**: immediate — no grace period. Benefits stop the moment the subscription expires.
- **Price**: set by admin in the dashboard, editable at any time
- **Payment**: online only via HesabPay or ePay
- **Renewal**: user manually re-subscribes. No automatic renewal in v1.

---

## Configuration (admin-owned, global)

```
subscriptionPriceAfn: Decimal (AFN/month)
subscriptionActive:   Boolean (toggle — when off, subscription cannot be purchased)
```

---

## What PRO Unlocks

| Feature | Non-subscribed | PRO |
|---|---|---|
| Booking user fee | Charged (if toggle on) | **Waived** |
| Team creation fee | Charged (if toggle on) | **Waived** |
| Matchmaking fee | Charged (if toggle on) | **Waived** |
| Team chat | Free | Free |
| Send match requests | Fee or free (based on toggle) | **Always free** |
| Create teams | Fee or free (based on toggle) | **Always free** |

## What PRO Does NOT Change

- **Club cut**: platform always takes its agreed cut from the club regardless of the booking user's subscription status
- **In-person club notifications**: when a PRO user books in-person, no notification is sent to the club owner to collect a platform fee from the user (because there is no user fee for PRO users)

---

## Payment Flow

```
User navigates to subscription page
→ Selects PRO plan, sees price
→ Chooses gateway (HesabPay or ePay)
→ Redirected to gateway checkout
→ On success:
   - New Subscription record created (status: ACTIVE)
   - startedAt = now (UTC)
   - expiresAt = startedAt + 30 days
   - amountPaidAfn snapshotted
   - gatewayName + transactionId snapshotted
→ On failure: no subscription created, user can retry
```

---

## Expiry

- A cron job runs every 5 minutes
- Finds all ACTIVE subscriptions where `expiresAt < now()`
- Batch updates them to `EXPIRED`
- On next action, user is treated as non-subscribed immediately
- No grace period, no warning notifications in v1

---

## Subscription Record (per payment cycle)

```
id:             UUID
userId:         FK → User
status:         ACTIVE | EXPIRED | CANCELLED
startedAt:      DateTime (UTC)
expiresAt:      DateTime (UTC)
amountPaidAfn:  Decimal (snapshot — price at time of purchase)
gatewayName:    String (hesabpay | epay)
transactionId:  String (unique — prevents duplicate subscriptions)
createdAt:      DateTime
updatedAt:      DateTime
```

One record per billing cycle. When a user re-subscribes after expiry, a new record is created. Historical records are kept for audit.

---

## Notes

- Admin can view all subscriptions per user in the admin dashboard
- Admin can manually grant or revoke a subscription (admin-only action, protected by role guard)
- Subscription price changes do not affect active subscriptions — only future purchases pay the new price
