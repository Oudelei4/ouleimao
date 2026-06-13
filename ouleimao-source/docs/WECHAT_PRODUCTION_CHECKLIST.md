# 微信 Native 支付上线生产环境清单

> 适用版本：V8.3-C / V8.3-C1（微信 Native 真实下单 + APIv3 验签/解密 + 主动查单）
> 域名基准：`https://ouleimao.top`
> 资金边界：本阶段**不开启 profit_sharing、不分账、不商家转账**。
> 本文档仅为配置说明，**不含任何密钥明文**。

---

## 一、生产环境必须配置的 8 个微信 Secrets

代码要求 8 项全部配齐，缺任一项 → `createWechatPayment` 直接返回 `WECHAT_PAY_CONFIG_INCOMPLETE`，无法下单。

| # | Secret Key | 用途 | 获取位置（微信商户平台 pay.weixin.qq.com）|
|---|---|---|---|
| 1 | `WECHAT_PAY_APP_ID`（或 `WECHAT_APP_ID`）| Native 下单 payload 的 `appid` | 与商户号已绑定的应用 AppID（公众号/服务号/开放平台应用），并在「产品中心 → AppID 账号管理」完成与 mchid 绑定 |
| 2 | `WECHAT_PAY_MCH_ID` | 商户号，鉴权头 + 收款主体 + 查单参数 | 商户平台首页 /「账户中心 → 商户信息」10 位商户号 |
| 3 | `WECHAT_PAY_API_V3_KEY` | 回调 resource 的 AES-256-GCM 解密（32 字节）| 「账户中心 → API 安全 → 设置 APIv3 密钥」（自设 32 位，仅设置时可见，须自存）|
| 4 | `WECHAT_PAY_PRIVATE_KEY` | 商户私钥，请求 RSA-SHA256 签名 | 申请 API 证书时本机生成的 `apiclient_key.pem` 内容（非平台下载）|
| 5 | `WECHAT_PAY_CERT_SERIAL_NO` | 鉴权头 `serial_no` | 「账户中心 → API 安全 → API 证书」查看证书序列号 |
| 6 | `WECHAT_PAY_PUBLIC_KEY` | 验证**回调通知签名**（缺则验签恒失败，订单变不成 paid）| 「账户中心 → API 安全 → 微信支付公钥」下载 |
| 7 | `WECHAT_PAY_PUBLIC_KEY_ID` | **回调身份**：与回调头 `Wechatpay-Serial` 比对（公钥模式公钥 ID，形如 `PUB_KEY_ID_...`）；缺则 V8.3-I.1 起回调被前置拒绝（不验签、不入账）| 「账户中心 → API 安全 → 微信支付公钥」页面所示公钥 ID（**不是**第 5 项的证书序列号）|
| 8 | `WECHAT_PAY_NOTIFY_URL` | 异步回调地址（下单时随请求传给微信）| 见第三节固定生产值 |

---

## 二、当前缺失项

截至本清单编写时，配置体检结果：

- ✅ 已配：`WECHAT_PAY_MCH_ID`、`WECHAT_PAY_API_V3_KEY`、`WECHAT_PAY_PRIVATE_KEY`、`WECHAT_PAY_CERT_SERIAL_NO`、`WECHAT_PAY_NOTIFY_URL`（值待改，见第三节）
- ❌ **缺 `WECHAT_PAY_APP_ID`**（含回退键 `WECHAT_APP_ID` 也未配）
- ❌ **缺 `WECHAT_PAY_PUBLIC_KEY`**
- ❌ **缺 `WECHAT_PAY_PUBLIC_KEY_ID`**（V8.3-I.1 新增；缺则回调被前置拒绝）

➡️ 上线前需补齐这 3 个 Secret，并将 `WECHAT_PAY_NOTIFY_URL` 改为正式生产值。

---

## 三、WECHAT_PAY_NOTIFY_URL 生产值（固定）

```
WECHAT_PAY_NOTIFY_URL=https://ouleimao.top/api/payments/wechat/notify
```

- 必须 HTTPS，必须是已 ICP 备案的正式域名。
- **当前值仍是 Replit 临时域名（`.pike.replit.dev`），不能作为最终正式回调地址** —— 微信商户平台不接受此类临时域名，无法通过域名校验。
- 上线前务必替换为上方固定值。同理 `ALIPAY_NOTIFY_URL` / `ALIPAY_RETURN_URL` 也应一并切到 `https://ouleimao.top/...`。

---

## 四、1 元真实支付测试步骤

前置：`PAYMENT_ENABLED=true`、`PAYMENT_MODE=production`（非 sandbox），7 项 Secret 全配齐，notify_url 已为正式域名。

1. **创建订单**：买卖双方走完选方案 → 订单意向双方确认 → 生成 `payment_orders`（金额 1 元 = `amountCents=100`）。
2. **选择微信支付**：前端支付入口选「微信支付」，调 create-payment（channel=wechat）。
3. **生成 code_url**：后端 `createWechatPayment` 调 `/v3/pay/transactions/native` → 返回 `code_url` → 前端渲染二维码；写入一条 `payment_attempts`（pending）+ `out_trade_no=PO{orderId}-{ts}`。
4. **扫码付款**：用真实微信 App 扫码，支付 ¥1。
5. **微信 notify 到后端**：微信回调 `POST https://ouleimao.top/api/payments/wechat/notify` → **(V8.3-I.1) 先校验 `Wechatpay-Serial` 头 === `WECHAT_PAY_PUBLIC_KEY_ID`** → 用 `WECHAT_PAY_PUBLIC_KEY` 验签 → 用 `WECHAT_PAY_API_V3_KEY` AES-256-GCM 解密 → **(V8.3-I.1) 严格校验 appid/mchid/out_trade_no/amount.total** → 金额校验（与 DB 订单金额相等仍由 `markWechatOrderPaid` 负责）。任一环节失败均返回非 200 且**绝不入账**。
6. **`payment_attempts=paid`**：notify 处理（compare-and-set 幂等）将对应 attempt 置 paid。
7. **`payment_orders=paid`**：同一事务把订单 `paymentStatus=paid` + `escrowStatus=not_started`（沿用既有状态机，不改）。
8. **前台 pay-result 显示支付成功**：轮询页查到 paid → 显示「支付成功」。
   - 兜底：若 notify 延迟，可调 `sync-wechat`（主动查单 trade_state=SUCCESS）补状态，结果一致。

**验收点**：`payment_attempts.status=paid`、`payment_orders.paymentStatus=paid`、`escrowStatus=not_started`、前台显示成功、商户平台「交易中心」可见该笔 ¥1 成功订单。

### notify 路由公网可访问性自检

- `curl -I https://ouleimao.top/api/payments/wechat/notify` —— 能建立 TLS、有 HTTP 响应（GET/HEAD 返回 4xx/405 正常，关键是非超时/证书错误）。
- `curl -X POST https://ouleimao.top/api/payments/wechat/notify -H "Content-Type: application/json" -d '{}'` —— 请求能打到后端（验签失败也行，非 502/超时/默认页）。
- 域名解析正确、80→443 跳转正常；从非本机网络（如手机 4G）复测排除内网假象；服务端日志确认收到该请求。

---

## 五、资金安全边界（本阶段强制）

- ❌ **不开启 `profit_sharing`** —— 下单 payload 已硬编码 `settle_info.profit_sharing: false`，资金直接进平台商户号，不冻结到「不可用余额」。
- ❌ **不做分账** —— 无任何分账接收方 / 分账请求调用。
- ❌ **不做商家转账** —— 无提现 / 转账到零钱 / 批量转账逻辑。

---

## 六、下一步执行顺序

> 严格按顺序执行，前一步未完成不进入下一步。

| 步骤 | 动作 | 完成判据 |
|---|---|---|
| **A** | 等 `ouleimao.top` HTTPS 正常 | `curl -I https://ouleimao.top` 返回有效响应、证书有效、API 服务已部署可达 |
| **B** | 配置 `WECHAT_PAY_APP_ID` | Secret 存在，且为已与 mchid 绑定的应用 AppID |
| **C** | 配置 `WECHAT_PAY_PUBLIC_KEY` | Secret 存在，内容为商户平台下载的微信支付公钥 |
| **C2** | 配置 `WECHAT_PAY_PUBLIC_KEY_ID` | Secret 存在，值为微信支付公钥页所示公钥 ID（与回调头 `Wechatpay-Serial` 一致）|
| **D** | 修改 `WECHAT_PAY_NOTIFY_URL` 为正式域名 | 值 = `https://ouleimao.top/api/payments/wechat/notify`，重启服务后后台体检页显示 httpsOk=true、isReplit=false |
| **E** | 微信商户平台确认 Native 支付回调 / 开发配置 | 支付域名 `ouleimao.top` 已登记并备案、在白名单内 |
| **F** | 做 1 元真实支付测试 | 按第四节走完闭环，三处状态（attempt/order/前台）齐全，商户平台可见成功订单 |

---

> 本文档为只读配置说明，编写过程未改任何业务代码、未改 env、未 requestEnvVar、未输出密钥明文。
