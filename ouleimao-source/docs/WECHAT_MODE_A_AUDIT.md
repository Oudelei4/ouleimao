# V8.3-B 模式A自动分账闭环审计报告（微信优先）

> 性质：**纯只读审计**，未改任何业务代码、状态机、UI、密钥。
> 审计时间：2026-06-08
> 资金模式目标：模式A（订单分账）= 买家付款 → 平台订单待交付/待结算 → 服务方交付 → 买家确认/自动确认 → 系统自动分账 → 平台扣服务费 → 服务方收剩余款。

---

## 一、核心问题逐条结论（基于现有代码 + 微信官方规则）

| # | 问题 | 结论 |
|---|---|---|
| 1 | 微信支付下单是否真实实现？ | **否**。`createWechatPayment` 在 production 模式下直接返回 `PAYMENT_NOT_IMPLEMENTED`「微信支付真实下单将在下一阶段启用」。纯占位桩。 |
| 2 | 微信 Native 支付是否真实实现？ | **否**。无 prepay/code_url 任何代码，仅状态文案提到"可接入 Native"。 |
| 3 | 微信 JSAPI 支付是否真实实现？ | **否**。无 JSAPI 下单、无 openid 获取、无前端调起。 |
| 4 | 微信 notify 是否真实验签/解密？ | **否**。`handleWechatNotify` 直接返回 `PRODUCTION_NOT_IMPLEMENTED`，不验签、不解密、不改库。 |
| 5 | payment_attempts 是否会在微信 notify 成功后标记 paid？ | **否**。微信 notify 不触碰任何表。 |
| 6 | payment_orders 是否会在微信 notify 成功后标记 paid？ | **否**。同上。 |
| 7 | 微信下单是否传 settle_info.profit_sharing=true？ | **否**。根本没有下单代码，全仓零处 `profit_sharing`。 |
| 8 | 是否实现微信请求分账 API？ | **否**。 |
| 9 | 是否实现微信查询分账结果 API？ | **否**。 |
| 10 | 是否实现微信解冻剩余资金 API？ | **否**。 |
| 11 | 是否实现微信添加分账接收方 API？ | **否**。 |
| 12 | 是否实现服务方 openid 获取和绑定？ | **否**。`seller_payout_accounts.providerOpenId` 仅用于支付宝 OAuth 绑定；微信 OAuth callback 未实现（V8.3-A 已确认并隐藏微信按钮）。 |
| 13 | 当前是否能做到"平台扣 25%，服务方拿 75%"？ | **否**。无任何分账/转账资金流动代码。`settlement` 表只记账（grossAmount/platformFee/payoutAmount），不发起打款。 |
| 14 | 微信普通商户 25% 含义 | **普通商户（直连）分账，分给接收方的总额上限 = 该比例（你后台显示 25%）。即接收方最多拿 25%。** 因此**微信直连普通商户分账无法支持服务方拿 75%。** |

---

## 二、Secrets 配置现状（仅检查存在性，不输出值）

### 微信
| Key | 状态 |
|---|---|
| WECHAT_PAY_MCH_ID | ✅ SET |
| WECHAT_PAY_API_V3_KEY | ✅ SET |
| WECHAT_PAY_PRIVATE_KEY | ✅ SET |
| WECHAT_PAY_CERT_SERIAL_NO | ✅ SET |
| WECHAT_PAY_NOTIFY_URL | ✅ SET |
| WECHAT_PAY_APP_ID / WECHAT_APP_ID | ❌ MISSING |
| WECHAT_PAY_PUBLIC_KEY（平台证书） | ❌ MISSING |
| WECHAT_APP_SECRET | ❌ MISSING |
| WECHAT_OAUTH_REDIRECT_URI | ❌ MISSING |

> 微信商户支付密钥基本齐全，**但缺 APP_ID**（下单必填）+ **缺平台证书/公钥**（notify 解密验签必需）+ **缺 OAuth 配置**（拿服务方 openid 必需）。

### 支付宝
| Key | 状态 |
|---|---|
| ALIPAY_APP_ID / PRIVATE_KEY / PUBLIC_KEY | ✅ SET |
| ALIPAY_NOTIFY_URL / RETURN_URL / GATEWAY | ✅ SET |
| ALIPAY_OAUTH_REDIRECT_URI | ❌ MISSING |

### 通用
| Key | 状态 |
|---|---|
| DATABASE_URL / TOKEN_ENCRYPTION_KEY / SESSION_SECRET | ✅ SET |
| PAYMENT_ENABLED / PAYMENT_MODE | ✅ SET |
| APP_BASE_URL / PUBLIC_BASE_URL / FRONTEND_URL | ❌ MISSING（邮件/回调基址硬编码 ouleimao.top 兜底） |

---

## 三、微信 25% 的真实含义（重点澄清）

用户后台显示分账比例 25%。在**微信支付「直连普通商户」分账（profit sharing）**规则下：

1. **这个 25% 是"可分给接收方的总额上限"**，不是"平台抽佣上限"。
2. 买家付款进**平台微信商户号**（平台是收款商户）。服务方若作为**分账接收方**，则**服务方最多只能拿到订单的 25%**，平台留下 ≥75%。
3. **若要服务方拿 75%**：必须让**服务方作为收款商户（二级商户）**收款，平台作为分账接收方抽 25% —— 这是**电商收付通/服务商二级商户**模式，需要服务方逐个进件成为二级商户。
4. **欧雷猫当前不具备**服务方二级商户/商户号入驻能力（代码、进件流程、资质均无）。
5. **结论：模式A（服务方拿大头 75%）用微信普通商户"分账"无法成立。**

---

## 四、替代方案评估

| 方案 | 能否让服务方拿 75% | 前置条件 | 评价 |
|---|---|---|---|
| **A. 微信电商收付通/二级商户** | ✅ 可以 | 服务方逐个进件二级商户、平台需服务商资质 | 最正规，但门槛最高、周期最长 |
| **B. 支付宝分账为主路径** | ⚠️ 同样受直连分账限制 | 支付宝 OAuth 配置 + 分账协议签约 | 支付宝 H5 收款已可用，但分账同样需签约；OAuth 缺 redirect_uri |
| **C. 微信商家转账到零钱（先收后转）** | ✅ 可以 | 开通"商家转账"产品权限 + 服务方实名 + 服务方 openid | **不是"分账"，是平台收 100% 后主动转 75% 给服务方**。不受 25% 分账上限约束。短期最可行的微信路径 |
| **D. 平台收款 + 人工结算** | ✅ 可以 | 无 | 仅限短期小范围测试，不可作长期方案 |

> **关键认知**：微信"分账(profit_sharing)"受 25% 上限约束；微信"商家转账到零钱"是**独立产品**，不受该上限约束，可向实名 openid 转任意金额（限额内）。模式A 在微信普通商户下，**只能走"商家转账"而非"分账"**。

---

## 五、各能力当前状态总表

| 项目 | 当前状态 | 是否已实现 | 钱流向 | 服务方是否自动收款 | 缺口 | 下一步 |
|---|---|---|---|---|---|---|
| 微信 Native 支付 | 占位桩 | ❌ | — | ❌ | 缺 APP_ID、下单代码、二维码 | 待定路径后开发 |
| 微信 JSAPI 支付 | 占位桩 | ❌ | — | ❌ | 缺 APP_ID、openid、下单代码 | 待定路径后开发 |
| 微信支付 notify | 占位桩 | ❌ | — | ❌ | 缺平台证书、验签解密、状态写入 | 待定路径后开发 |
| 微信分账 profit_sharing | 无 | ❌ | — | ❌ | 受 25% 上限，方向错误 | **放弃用于模式A** |
| 微信分账接收方 | 无 | ❌ | — | ❌ | 无 | 不走此路 |
| 微信请求分账 | 无 | ❌ | — | ❌ | 无 | 不走此路 |
| 微信查询分账 | 无 | ❌ | — | ❌ | 无 | 不走此路 |
| 微信解冻剩余资金 | 无 | ❌ | — | ❌ | 无 | 不走此路 |
| 微信商家转账到零钱 | 无 | ❌ | 平台→服务方 | ❌ | 缺转账权限+服务方实名 openid | **模式A 微信主路径候选** |
| 支付宝支付（H5） | 真实可用 | ✅ | 买家→平台支付宝商户 | ❌ | — | 已上线 |
| 支付宝分账 | 无 | ❌ | — | ❌ | 缺分账签约+OAuth | 候选路径 B |
| settlement 记录 | 仅记账 | ⚠️ 部分 | 不动钱 | ❌ | **无任何打款/转账触发** | 接入转账后联动 |

---

## 六、今晚必答结论

**1. 当前钱会先进哪里？**
仅支付宝 H5 可用 → 买家付款进**平台支付宝商户账户**。微信完全未实现，微信付款路径不存在。

**2. 服务方现在能不能自动收款？**
**不能。** 全仓无任何转账/分账资金流动代码。`settlement` 表只生成数字记录（grossAmount/platformFee/payoutAmount），`settlement.paid` 按设计"只能真实第三方打款成功后系统写入"，但**该打款代码根本不存在**，所以服务方永远不会自动到账。

**3. 当前有没有真实分账？**
**没有。** 零处 profit_sharing / 转账 / receivers 代码。

**4. 微信 25% 是否阻碍"服务方拿 75%"？**
**是。** 直连普通商户分账，接收方上限 25%，服务方最多拿 25%，无法拿 75%。

**5. 模式A 当前能不能按微信普通商户实现？**
- 用"**分账**"：**不能**（25% 上限方向相反）。
- 用"**商家转账到零钱**"：**可以**（平台收 100% 后转 75% 给服务方），但需开通商家转账权限 + 服务方实名 + openid 绑定。

**6. 最小可开发闭环（待路径确认后）：**
推荐**微信商家转账路径**最小闭环：
1. 配齐 WECHAT_PAY_APP_ID + 平台证书/公钥 + APP_SECRET + OAUTH_REDIRECT_URI
2. 微信下单（JSAPI 需 openid / Native 扫码二选一），**无需** profit_sharing
3. 微信 notify 真实验签解密 → payment_attempts.paid → payment_orders.paid + escrowStatus 推进
4. 服务方绑定微信 openid（微信 OAuth）
5. 买家确认完成 → 现有 `autoCreateSettlement` 算出 platformFee（按 platformFeeRate）/ payoutAmount
6. 新增"微信商家转账"调用：转 payoutAmount 给服务方 openid → 成功后写 settlement.paid + 记 fail_reason 可重试
7. 服务费比例从 `platform_settings.platformFeeRate` 读取（已存在，当前默认万分之 10 = 0.1%，需改为 25%）

**7. 哪些必须等微信/支付宝后台配置或资质？**
- 微信：APP_ID、平台证书/公钥、APP_SECRET、OAUTH_REDIRECT_URI、**商家转账产品权限开通**
- 支付宝：OAUTH_REDIRECT_URI（OAuth 绑定收款）、分账签约（若走支付宝分账）
- 二级商户路径（若选 A）：服务商资质 + 服务方逐个进件

**8. 如果今晚要开发，只能开发哪一小步？**
本轮声明为**只读审计**，已完成、不写业务代码。
若下一轮要动手，建议第一小步只做**不涉及资金、可独立验证**的部分：**微信下单 + notify 真实验签解密 + payment_orders/payment_attempts.paid 写入**（即把"买家能用微信付款且订单正确变 paid"打通），分账/转账留到资金路径与权限确认后再做。**绝不在权限未开通前编造分账/转账成功。**

---

## 七、现有结算逻辑事实记录（供后续接入参考）

- `settlement-util.ts` 的 `autoCreateSettlement`：买家确认完成（escrowStatus=released）时**幂等创建** settlement 记录，按 `platformFeeRate` 算 platformFee/payoutAmount，校验服务方有 verified 收款账户，按 settleWaitDays 设等待期。**仅记账，不打款。**
- `calcSettlementAmounts(gross, feeRateBasisPoints)`：platformFee = floor(gross × feeRate / 10000)，payoutAmount = gross − platformFee。**当前默认 platformFeeRate=10（万分之十=0.1%），模式A 需改为 2500（25%）。**
- `admin-settlements.ts`：管理员可手动设 pending/held/cancelled/failed/not_ready，**唯独 paid 禁止手动设置**，注释明确"只能由真实打款成功后系统写入"。当前无任何代码会写入 paid。
- 投方案前强制 verified 收款账户（`applications.ts`），该规则本轮未动。
