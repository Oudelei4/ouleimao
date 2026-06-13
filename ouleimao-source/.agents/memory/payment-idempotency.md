---
name: Payment paid-marking idempotency
description: How to make "mark order paid" safe under concurrent notify + active polling
---

# Payment paid-marking idempotency

When two independent code paths can mark the same order paid — the async gateway
**notify/webhook** AND a buyer-triggered **sync/poll query** (plus the gateway's own
retries) — an in-memory `if (order.paymentStatus === 'paid')` early return is NOT
enough. Both callers read the stale unpaid row, both pass the check, both fire
notifications/emails/audit logs.

**Rule:** the paid transition must be an atomic compare-and-set at the DB layer:
`UPDATE ... SET paid WHERE id = ? AND payment_status != 'paid' RETURNING id`.
Only the caller that gets a non-empty `returning()` actually won the race and may
send side effects (notify both parties, write activity log, trigger settlement).
Losers get 0 rows back → return an idempotent "already_paid" with `changed:false`
and send nothing.

**Why:** without this, WeChat/Alipay retries + the sync endpoint duplicate buyer/
provider emails and audit rows on every paid order. Found during V8.3-C WeChat
Native closed-loop review.

**How to apply:** any new payment channel's `mark*OrderPaid` helper (and its
call sites in `create-payment` reuse, the `sync-*` poll endpoint, and the
`notify` route) must route through the same compare-and-set helper and branch on
its result status (`paid` / `already_paid` / `amount_mismatch`). Amount validation
in cents (int) for WeChat; Alipay compares amount in yuan (string).
