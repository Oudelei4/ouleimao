# 支付通道接入说明

> 版本：V7.8-A（基于 V7.7-B 支付宝 H5 真实接入）
> 微信支付暂缓（缺 WECHAT_PAY_APP_ID），不在本版本范围内。

---

## 一、当前状态

| 变量 | 生产值 | 说明 |
|------|--------|------|
| `PAYMENT_ENABLED` | `true` | 支付宝 H5 已真实接入 |
| `PAYMENT_MODE` | `production` | 生产模式 |
| 支付宝通道 | ✅ 已接入 | `alipay.trade.wap.pay`，纯 Node.js RSA2 签名 |
| 微信支付 | ⏸ 暂缓 | 缺 `WECHAT_PAY_APP_ID`，后续接入 |

---

## 二、支付宝接入所需环境变量

| 变量名 | 说明 | 是否必填 |
|--------|------|---------|
| `ALIPAY_APP_ID` | 支付宝开放平台 App ID | ✅ 必填 |
| `ALIPAY_PRIVATE_KEY` | 应用私钥 PEM（RSA2，含换行） | ✅ 必填 |
| `ALIPAY_PUBLIC_KEY` | 支付宝公钥 PEM（用于验签） | ✅ 必填 |
| `ALIPAY_GATEWAY` | 支付宝网关，生产为 `https://openapi.alipay.com/gateway.do` | ✅ 必填 |
| `ALIPAY_NOTIFY_URL` | 异步回调（必须 HTTPS）| ✅ 必填 |
| `ALIPAY_RETURN_URL` | 同步跳转（用户付款后回到此页） | ✅ 必填 |

### 正式域名回调配置（ouleimao.top）

```
ALIPAY_NOTIFY_URL=https://ouleimao.top/api/payments/alipay/notify
ALIPAY_RETURN_URL=https://ouleimao.top/orders/pay-result
```

> **重要**：环境变量改完后，还必须登录**支付宝开放平台控制台**将应用的
> 「授权回调地址」同步更新为 `https://ouleimao.top`，否则回调会被拒绝。

---

## 三、微信支付（暂缓，留存配置参考）

| 变量名 | 说明 |
|--------|------|
| `WECHAT_PAY_MCH_ID` | 商户号 |
| `WECHAT_PAY_APP_ID` | 公众号 / 小程序 AppID（当前缺失） |
| `WECHAT_PAY_API_V3_KEY` | API v3 密钥 |
| `WECHAT_PAY_CERT_SERIAL_NO` | 商户证书序列号 |
| `WECHAT_PAY_PRIVATE_KEY` | 商户 API 私钥 PEM |
| `WECHAT_PAY_NOTIFY_URL` | `https://ouleimao.top/api/payments/wechat/notify` |

---

## 四、完整环境变量迁移清单

以下变量全部来自环境，代码中无硬编码：

```bash
# === 基础 ===
NODE_ENV=production
PORT=8080
DATABASE_URL=postgresql://...
SESSION_SECRET=<随机64位字符串>
PUBLIC_BASE_URL=https://ouleimao.top   # 邮件链接、通知链接基准域名

# === 支付宝 ===
PAYMENT_ENABLED=true
PAYMENT_MODE=production
ALIPAY_APP_ID=
ALIPAY_PRIVATE_KEY=
ALIPAY_PUBLIC_KEY=
ALIPAY_GATEWAY=https://openapi.alipay.com/gateway.do
ALIPAY_NOTIFY_URL=https://ouleimao.top/api/payments/alipay/notify
ALIPAY_RETURN_URL=https://ouleimao.top/orders/pay-result

# === 微信支付（暂缓，填写后生效）===
# WECHAT_PAY_MCH_ID=
# WECHAT_PAY_APP_ID=
# WECHAT_PAY_API_V3_KEY=
# WECHAT_PAY_CERT_SERIAL_NO=
# WECHAT_PAY_PRIVATE_KEY=
# WECHAT_PAY_NOTIFY_URL=https://ouleimao.top/api/payments/wechat/notify

# === 邮件 ===
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=<邮箱授权码，非登录密码>
SMTP_FROM=欧雷猫 <your@qq.com>

# === 对象存储 ===
DEFAULT_OBJECT_STORAGE_BUCKET_ID=
PRIVATE_OBJECT_DIR=
PUBLIC_OBJECT_SEARCH_PATHS=

# === 媒体审核 ===
MEDIA_AUTO_APPROVE=true
```

---

## 五、支付流程说明（V7.7-B）

```
用户点击「立即支付」
  → POST /api/payment-orders/:id/create-payment
  → 后端调 alipay.trade.wap.pay，RSA2 签名（纯 Node.js crypto，零外部 SDK）
  → 返回支付宝 H5 支付链接
  → 前端跳转支付宝收银台
  → 用户完成支付
  → 支付宝异步 POST /api/payments/alipay/notify
  → 后端验签 + 金额校验 + 幂等处理
  → payment_attempts.status = paid
  → payment_orders.payment_status = paid, escrow_status = not_started
  → 写站内通知 + 发邮件
  → 用户同步跳回 /orders/pay-result（轮询30s确认状态）
```

---

## 六、支付切换正式域名步骤（Replit → 阿里云）

1. **更新环境变量**（阿里云服务器 `.env.production`）：
   ```
   ALIPAY_NOTIFY_URL=https://ouleimao.top/api/payments/alipay/notify
   ALIPAY_RETURN_URL=https://ouleimao.top/orders/pay-result
   PUBLIC_BASE_URL=https://ouleimao.top
   ```

2. **支付宝开放平台控制台**：
   - 登录 [open.alipay.com](https://open.alipay.com)
   - 找到对应应用 → 功能列表 → 手机网站支付
   - 更新「授权回调地址」为 `https://ouleimao.top`

3. **重启后端服务**：
   ```bash
   pm2 restart api-server
   ```

4. **1 元真实支付端到端验收**：
   - 新建一笔 1 元的支付订单
   - 完整走：下单 → 跳转 → 支付 → 等待 notify → 检查 `payment_attempts`（status=paid）→ 检查 `payment_orders`（payment_status=paid）→ 用户侧页面显示正确
   - 如 notify 未命中，检查 Nginx 是否正确代理 `/api/payments/alipay/notify`

5. **确认不能重复付款**：同一 `payment_order_id` 已付款后，「立即支付」按钮不应再次出现或已置灰。

---

## 七、安全规则（不可违反）

- 私钥（`ALIPAY_PRIVATE_KEY`、`WECHAT_PAY_PRIVATE_KEY`）**永远不**出现在日志、错误信息、API 响应中
- notify 原文在写入 `raw_notify` 前**必须删除 sign 字段**
- 金额校验：notify 中的 `total_amount` 必须与 `payment_attempts.amount_cents / 100` 比对，不一致拒绝
- 幂等：同一 `out_trade_no` 的 notify 只处理一次（通过 `payment_attempts` 唯一索引保障）
- 不做退款自动打款、不做提现、不做分账（当前版本）
