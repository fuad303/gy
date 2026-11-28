# Revenue Model — Team Creation Fee

**Status:** Agreed  
**Scope:** Fee charged when a user creates a team.

---

## Rules

- **Flat fee only** — no percentage option
- **Subscribed (PRO) users**: no fee, team creation is free
- **Non-subscribed users**: charged the flat fee if toggle is on
- **Toggle**: admin can turn this on or off at any time
  - Off = team creation is free for everyone (default during early growth)
  - On = non-subscribed users must pay the flat fee before the team is created

---

## Configuration (admin-owned, global)

```
teamCreationFeeAfn:    Decimal (AFN)
teamCreationFeeActive: Boolean
```

---

## Flow

### Toggle OFF (default)
```
Any user → creates team → no payment → team created immediately
```

### Toggle ON — PRO user
```
PRO user → creates team → no payment → team created immediately
```

### Toggle ON — non-subscribed user
```
Non-subscribed user → attempts to create team
→ System checks teamCreationFeeActive = true
→ Payment required: flat fee AFN via gateway
→ On payment success → team created
→ On payment failure → team not created
```

---

## Notes

- Fee amount is set by admin in the dashboard, editable at any time
- Historical `creationFeePaid` boolean is snapshotted on the Team record
- No refund if the team is later deleted or blocked
