---
name: Payment channel isolation
description: How alipay/wechat enable switches gate NEW payments only, never callbacks
---

# 支付渠道独立开关（V8.3-I）

每个支付渠道有自己的启用开关：`ALIPAY_ENABLED` / `WECHAT_PAY_ENABLED`。
`isAlipayEnabled() = isPaymentEnabled() && envFlagTrue("ALIPAY_ENABLED")`（wechat 同理）。
env 未设 / 非真值 → false（安全失败，不会默认进入真实支付）。

**Why:** 单一 `PAYMENT_ENABLED` 同时控两个渠道会导致「想暂停一个渠道就得关掉全部支付」，无法做到支付宝维护、微信照常。

**How to apply:**
- 这两个开关**只拦「新建支付单」**（`createAlipayPayment`/`createWechatPayment` + `create-payment` 路由的渠道级早拒）。
- **绝不**在 notify 异步回调路由上加这些开关——已有订单的回调必须始终可达，否则用户付了款却标记不了 paid，造成资金事故。
- 渠道被暂停时返回 `ALIPAY_DISABLED` / `WECHAT_PAY_DISABLED` + 友好文案「…通道暂时维护」，而不是静默失败。
- 前端「是否可支付 / 就绪横幅」要以**当前主线渠道**的 `configured && enabled` 判定，不要用后端 `anyReady`（它只看 configured，会在「已配置但被禁用」时出现似死按钮）。`anyReady` 仍被后台 readiness 清单用作「配置完整性」，语义不要混改。
