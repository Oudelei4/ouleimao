---
name: Deposit money units
description: How task deposit amounts are stored and the display convention for all money fields.
---

# Deposit / money unit convention

`tasks.deposit_amount` (frontend `task.depositAmount`) is stored in **分 (cents)**.
Confirmed by DB rows (200/300/500 → ¥2/¥3/¥5) and publish.tsx presets ("1000"=¥10 etc.)
plus custom calc `Math.round(yuan * 100)`. The API returns the raw cents value.

**Rule:** all deposit / money displays must go through `formatMoneyCents` in
`artifacts/ai-jie-dan/src/lib/money.ts`. Never write inline `/ 100` in a page.

**Why:** a hall/detail mismatch shipped because the 需求大厅 badge divided by 100
(showed ¥3) while one detail spot rendered the raw cents (showed ￥300). Centralizing
formatting prevents this class of unit drift.

**How to apply:** when adding any new place that shows a 分-stored amount, import and
call `formatMoneyCents(amountCents)`; it returns "" for 0/null/undefined so guard the
surrounding conditional (e.g. `task.needDeposit && task.depositAmount && ...`).
Note other money fields in the app (provider_deposits `amountCents`, settlements,
admin finance) are also cents but currently use local `/100` helpers — fine, but new
task-deposit code should prefer `formatMoneyCents`.
