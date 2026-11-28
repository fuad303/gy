# Revenue Model — Matchmaking Fee

**Status:** Agreed  
**Scope:** Fee charged when a user sends a match request to another team.

---

## Rules

- **Flat fee only** — no percentage option
- **Subscribed (PRO) users**: no fee for the duration of their 1-month subscription
- **Non-subscribed users**: charged the flat fee if toggle is on
- **Toggle**: admin can turn this on or off at any time
  - Off = matchmaking is free for everyone (default during early growth)
  - On = non-subscribed users must pay the flat fee per match request sent

---

## Configuration (admin-owned, global)

```
matchmakingFeeAfn:    Decimal (AFN)
matchmakingFeeActive: Boolean
```

---

## Flow

### Toggle OFF (default)
```
Any user → sends match request → no payment → request sent immediately
```

### Toggle ON — PRO user (active subscription)
```
PRO user → sends match request → no payment → request sent immediately
```

### Toggle ON — non-subscribed user
```
Non-subscribed user → attempts to send match request
→ System checks matchmakingFeeActive = true
→ Payment required: flat fee AFN via gateway
→ On payment success → match request sent
→ On payment failure → match request not sent
```

---

## Notes

- Fee is per request sent — each new match request requires payment if toggle is on and user is not subscribed
- Fee amount is set by admin in the dashboard, editable at any time
- Fee is non-refundable — if the target team rejects the request, the fee is not returned
- `feeAmountAfn` and `feePaid` are snapshotted on the MatchRequest record at the time of sending
