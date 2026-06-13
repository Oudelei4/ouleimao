---
name: WeChat notify dev/prod environment split
description: Why dev WeChat payments show notify "order NOT FOUND" 500s, and the paid-status vs real-payout distinction
---

# WeChat notify env mismatch (dev vs prod)

`WECHAT_PAY_NOTIFY_URL` is a single global Secret pointing at the PROD deployment
domain. `createWechatPayment` sends that notify_url to WeChat regardless of which
environment created the order. Dev and prod use SEPARATE databases.

So an order created on the **dev preview** tells WeChat to call the **prod**
`/api/payments/wechat/notify`. Prod's DB has no such order → handler logs
`[wechat.notify] order NOT FOUND outTradeNo=PO<id>-...` and returns 500. WeChat
retries for ~24h. These 500s are HARMLESS to the dev order.

**Why dev orders still settle:** the frontend polls `GET /api/payment-orders/:id/sync-wechat`
(主动查单), which calls WeChat trade-query by out_trade_no and, on SUCCESS, runs the
same `markWechatOrderPaid` CAS. That marks the dev order paid within seconds — no
notify needed. Polling is the dev fallback.

**How to apply:**
- Real payment acceptance must be done ON PROD (the published deployment) so order
  creation and notify both hit the prod DB → notify marks paid instantly.
- Dev "real" payments work too, but only via polling; prod will log NOT-FOUND 500s
  for them — ignore those.

## paid status != money to the seller
`payment_status=paid` / `escrow_status=released` are the platform's internal record
state. They do NOT move funds to the service provider. There is NO 分账 / 商家转账 /
提现 / 自动到账 by design (replit.md 资金安全底线 forbids it). A paid order's money
sits in the platform's WeChat 商户号 balance. "立即到账 to sellers" would require
building real payout (WeChat 分账/转账 product + compliance) — a separate, explicit
project, never silently enabled.
