# 支付宝生产回调 1 元测试 Checklist

> 文档版本：支付宝生产回调准备包
> 域名基准：https://ouleimao.top
> 范围：仅限支付宝支付端到端验证；微信支付、D3 真实保证金不在本轮范围内。

---

## 前置条件（先全部满足，再执行测试步骤）

| # | 检查项 | 验收标准 | 状态 |
|---|---|---|---|
| P1 | 支付宝商户准入通过 | 开放平台「我的应用」审核状态为"通过"，`alipay.trade.wap.pay` 功能已申请 | ☐ |
| P2 | 公安部新增网站备案通过 | `ouleimao.top` 已在公安网安平台完成备案，可正常访问 | ☐ |
| P3 | `ouleimao.top` 已部署正式项目 | 访问 `https://ouleimao.top` 返回欧雷猫主页，无跳转错误 | ☐ |
| P4 | HTTPS 已配置且证书有效 | 浏览器地址栏显示锁头，证书未过期，无 mixed content 警告 | ☐ |
| P5 | 生产 env 已配置 ouleimao.top 正式地址 | Replit Secrets（或服务器 .env）中：`ALIPAY_NOTIFY_URL=https://ouleimao.top/api/payments/alipay/notify`、`ALIPAY_RETURN_URL=https://ouleimao.top/orders/pay-result`，**不含任何 replit.dev 临时域名** | ☐ |
| P6 | `PAYMENT_ENABLED=true` 且 `PAYMENT_MODE=production` | 后台「支付设置」页显示"支付已启用 / 生产模式" | ☐ |
| P7 | 支付宝开放平台后台已填写回调地址 | 开发设置 → 授权回调地址：`https://ouleimao.top/api/oauth/alipay/callback`；应用网关（notify_url）域名白名单包含 `ouleimao.top` | ☐ |
| P8 | 服务器防火墙允许支付宝 IP 入站 | 支付宝 notify 来源 IP 段已加入白名单（或全放开 80/443），不会被拦截 | ☐ |

---

## 测试步骤（按顺序执行）

| # | 步骤 | 操作 | 预期结果 |
|---|---|---|---|
| T1 | 创建 1 元测试需求 | 以「买家账号 A」登录 → `/publish` 发布标题含"1元测试"的需求，预算 1.00 元 | 需求发布成功，跳转到需求详情页 |
| T2 | 创作者投方案 | 以「服务方账号 B」登录 → 在需求详情页投方案，报价 1.00 元 | 方案提交成功，状态"待选" |
| T3 | 选中方案 → 进入订单 | 买家 A 选择 B 的方案 → 确认 → 进入订单意向 → 双方确认 → 生成支付订单 | `payment_orders` 中创建一条记录，`paymentStatus=unpaid` |
| T4 | 发起支付宝支付 | 买家 A 在支付订单页点击「立即支付」→ 选择支付宝 → 点击跳转 | 跳转到支付宝 H5 收银台，金额显示 ¥1.00 |
| T5 | 完成支付 | 在支付宝收银台完成付款（可用 1 元红包或最小金额） | 支付宝跳回 `https://ouleimao.top/orders/pay-result?order_id=xxx` |
| T6 | 检查 pay-result 页面 | 观察 `/orders/pay-result` 页面 | 页面轮询后显示"支付成功"或"已付款，等待服务方开始" |
| T7 | 检查 payment_attempts | 管理员后台 → 查询 DB：`SELECT * FROM payment_attempts WHERE payment_order_id = <id>` | `status=paid`，`third_party_trade_no` 非空，`paid_at` 有值 |
| T8 | 检查 payment_orders | 管理员后台 → DB：`SELECT payment_status, escrow_status FROM payment_orders WHERE id = <id>` | `payment_status=paid`，`escrow_status=not_started` |
| T9 | 检查 notify 返回 success | 查看服务器日志：`grep "alipay.notify" /logs/api.log` 或后台日志 | 出现 `[alipay.notify] order PAID`，**无** `sign FAILED` 或 `amount MISMATCH` |
| T10 | 确认 notify 返回给支付宝 "success" | 支付宝开放平台 → 我的应用 → 交易查询 → 该笔订单通知状态 | 显示"通知成功"（支付宝已收到 "success" 响应，停止重发）|
| T11 | 确认站内通知 | 买家 A + 服务方 B 各自检查站内通知铃铛 | 买家收到"支付成功"通知，服务方收到"买家已付款，请开始交付"通知 |

---

## 不在本轮范围内（禁止测试）

- ❌ 微信支付端到端流程（代码骨架，`WECHAT_PAY_APP_ID` 缺失）
- ❌ D3 真实保证金（`provider_deposits not_paid → held` 状态机需真实支付接入后另行实现）
- ❌ 退款真实触发（需先通过完整支付流程积累真实 trade_no）
- ❌ 结算（settlement）真实触发

---

## 回调地址清单（填入各平台后台）

```
支付宝开放平台 → 我的应用 → 开发设置：
  异步通知地址 (notify_url)  = https://ouleimao.top/api/payments/alipay/notify
  同步跳转地址 (return_url)  = https://ouleimao.top/orders/pay-result
  授权回调地址 (OAuth)       = https://ouleimao.top/api/oauth/alipay/callback

微信（当前骨架，待开发后填写）：
  支付回调通知地址            = https://ouleimao.top/api/payments/wechat/notify
  网页授权回调域名             = ouleimao.top（路由待实现）
```
