# Revenue Model — Club Registration Fee

**Status:** Agreed  
**Scope:** Fee charged when a club owner registers a new club (any club, 1st or 2nd+).

---

## Rules

- **No global toggle** — decision is made per registration request at approval time
- **Per-request decision** — when admin reviews a club registration request, they choose:
  - Fee required: yes or no
  - If yes: set the amount (flat AFN)
- **No subscription bypass** — this is a club-owner agreement, not a user/player feature. PRO subscription has no effect here.
- **First club**: admin can still enforce a fee if they want, or waive it — it's their call per request
- **2nd+ clubs**: same — admin decides per request

---

## Configuration (admin-owned, per registration request)

Set at the time admin approves the `ClubRegistrationRequest`:

```
registrationFeeRequired: Boolean   (admin toggles per request)
registrationFeeAfn:      Decimal   (amount, if required)
feePaid:                 Boolean   (set to true after payment confirmed)
```

These fields live on the `ClubRegistrationRequest` record.

---

## Flow

### Admin approves with no fee
```
Admin reviews request → sets registrationFeeRequired = false → approves
→ Club record created immediately
→ Club owner notified of approval
```

### Admin approves with fee required
```
Admin reviews request → sets registrationFeeRequired = true → sets amount → approves
→ Club owner notified: "Your registration is approved, pay X AFN to activate your club"
→ Club owner pays via gateway
→ On payment success → feePaid = true → Club record created and activated
→ On payment failure → Club not created, owner can retry payment
```

### Admin rejects
```
Admin reviews request → rejects with optional reason
→ Club owner notified of rejection
→ No fee involved
```

---

## Notes

- The actual `Club` record is NOT created until:
  - Fee is not required: immediately on approval
  - Fee is required: only after `feePaid = true`
- Fee amount is set freely by admin per request — no default, no global value
- Fee is non-refundable once paid
- `feeAmountAfn` and `feePaid` are snapshotted on the `ClubRegistrationRequest` record for audit trail
