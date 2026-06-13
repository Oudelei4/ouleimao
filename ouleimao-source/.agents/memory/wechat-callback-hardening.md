---
name: WeChat notify callback hardening gate order
description: Required ordering and responsibility split for the WeChat Native pay notify route's security gates.
---

# WeChat notify callback gate order (公钥模式)

Notify route (`POST /api/payments/wechat/notify`) must run gates in this exact order, each failing **non-200 (fail, NOT ack)** so WeChat retries instead of recording a false success:

1. header/body presence
2. `Wechatpay-Serial` header === local `WECHAT_PAY_PUBLIC_KEY_ID` (`checkWechatpaySerial`) — BEFORE signature verify
3. signature verify (`verifyWechatNotifySignature`)
4. envelope parse + `event_type`/`resource` filter (non-success event → **ack**, intentional)
5. AES-256-GCM decrypt
6. strict identity: appid/mchid/out_trade_no/amount.total positive int (`checkWechatNotifyIdentity`) — BEFORE any paid-marking
7. `trade_state==="SUCCESS"` else **ack**
8. `markWechatOrderPaid` CAS

**Why:** serial/sign/identity must all pass before reaching paid-marking so forged callbacks can never settle an order. ack() is only for events we deliberately ignore (non-success event_type, non-final trade_state); every security/integrity failure must fail() to force retry, never ack().

**Responsibility split (do not duplicate):** `checkWechatNotifyIdentity` only validates amount is a positive integer (cents). Equality against the DB order amount stays inside `markWechatOrderPaid` CAS (amount_mismatch). Never move DB-amount equality into the identity helper.

**Secret hygiene:** log only `reason` enums and `serialTail` (last 4) — never full serial / public key / signature / decrypted payload.

`WECHAT_PAY_PUBLIC_KEY_ID` is the public-key id shown on the 微信支付公钥 page — NOT `WECHAT_PAY_CERT_SERIAL_NO` (that is the request-signing serial). It is in `WECHAT_FIELDS`, so dev-unset → `getWechatStatus().configured=false`.
