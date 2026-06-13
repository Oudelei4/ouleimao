# AI接单广场（欧雷猫）/ AI 供需任务平台

> 当前版本：**V8.3-I.1**（微信回调身份最小加固：Wechatpay-Serial 校验 + 解密后商户身份严格校验；无生产部署/无真实密钥/无真实支付）
> 历史版本详细摘要见 `docs/CHANGELOG.md`，状态总览见 `docs/CURRENT_STATE.md`。

## 项目定位

让「有 AI 需求的人」和「会 AI 的创作者」互相找到对方的撮合平台：AI 需求整理 + 服务方能力匹配 + 交易协作。买家发需求，服务方投方案，平台保障沟通与交易。

## 当前上线冲刺优先级

注册/登录 → 发布需求 → 报价/私聊 → 选方案 → 支付 → 交付 → 确认 → 结算 → 纠纷处理。

## 资金安全底线（绝对不能违反）

- ❌ 不得乱改 `payment_orders`
- ❌ 不得乱改 `payment_attempts`
- ❌ 不得绕过 verified 收款账户拦截
- ❌ 不得编造已分账
- ❌ 不得编造资金托管
- ❌ 不得编造自动到账
- ❌ 未明确进入支付阶段前，不接入真实支付 / 托管 / 提现
- ❌ 不开启 profit_sharing、不做分账、不做商家转账

## 当前支付状态

### 微信支付（主线）

- V8.3-C 已实现微信 Native **后端闭环**（下单 / APIv3 验签 + AES-256-GCM 解密 + 幂等 notify / 主动查单）。
- V8.3-I 前端已翻转为微信 Native 扫码为主线（桌面+移动统一展示二维码，不跳转、无 JSAPI/H5）；轮询走 `GET sync-wechat`；主 CTA 橙色 `#FF7A00`。
- V8.3-I 渠道安全隔离：`ALIPAY_ENABLED` / `WECHAT_PAY_ENABLED` 两个独立开关（不再用单一 `PAYMENT_ENABLED` 控两渠道），env 未设安全失败为 false；dev 已设 `ALIPAY_ENABLED=false`、`WECHAT_PAY_ENABLED=true`。
- V8.3-I.1 回调身份最小加固：notify 入口先校验 `Wechatpay-Serial` 头 === `WECHAT_PAY_PUBLIC_KEY_ID`（缺失/未配置/不一致即非 200 拒绝，不验签不入账）；解密后严格校验 `appid/mchid/out_trade_no/amount.total`（任一不符即拒绝且绝不调用 `markWechatOrderPaid`）。与 DB 金额相等校验仍由 `markWechatOrderPaid` CAS 负责，未改其逻辑。
- ✅ 微信 8 项配置已配齐（Secrets 全局）：`WECHAT_PAY_APP_ID` / `WECHAT_PAY_PUBLIC_KEY` / `WECHAT_PAY_PUBLIC_KEY_ID` 已补齐；dev `channel-status` 显示 wechat `configured=true / missingCount=0 / enabled=false`（保持安全关闭）。
- ⚠️ `WECHAT_PAY_NOTIFY_URL` / `WECHAT_PAY_ENABLED` 历史上同时存在于 shared env 与 secret 两处（env 覆盖 secret 导致脏值），已删除 shared env 重复项，二者现仅存于 Secrets 单一来源。
- `WECHAT_PAY_NOTIFY_URL` 当前配为 Replit Deployment 域名 `https://ai-task-plaza.replit.app/api/payments/wechat/notify`（HTTPS 可达）；最终阿里云生产仍应切到 `https://ouleimao.top/api/payments/wechat/notify`。
- ⚠️ 线上 Deployment 构建**停留在 2026-05-11**（`listDeploymentBuilds` 确认：自此无任何新构建，`hasSuccessfulBuild=true` 仅反映这次旧构建）。该旧镜像早于微信支付路由，故线上 `/api/healthz`=200 但 `/api/payment/channel-status`、`/api/payments/wechat/notify` 等支付路由 404。**构建链路本身已验证正确**（`build.mjs` 先 `rm -rf dist` 再从 `src/index.ts` esbuild 重建、失败 `process.exit(1)`；`artifact.toml` build→run 指向 `dist/index.mjs`；dev 工作流跑的就是同一条链；本地以生产命令启动新产物 healthz=200 / channel-status=200 / notify=401，四条支付路由齐全）。**唯一阻塞 = 自 5-11 起没有真正触发过新构建**，需用户**重新点击 Publish 并确认生成一条日期为当天的新构建**；TLS/DNS 正常（无证书错误、无超时）。
- 当前**未开启 profit_sharing、未做分账、未做商家转账**。
- 当前**尚未完成真实 1 元支付测试**。
- 生产配置清单见 `docs/WECHAT_PRODUCTION_CHECKLIST.md`，Mode A 审计见 `docs/WECHAT_MODE_A_AUDIT.md`。

### 支付宝

- V8.3-I 支付宝**安全暂停**：`createAlipayPayment` 被 `isAlipayEnabled()` 闸门拦截，新建支付返回 `ALIPAY_DISABLED`「支付宝通道暂时维护」；前端入口改为「暂时维护」灰态。
- ⚠️ 支付宝 **notify 回调路由保持不动**（不关回调）：暂停只拦「新建支付」，已有订单回调仍可标记 paid；绝不删 alipay 代码/密钥/订单。
- 支付宝分账 / 授权仍需后续恢复后推进。
- 生产清单见 `docs/ALIPAY_PRODUCTION_CHECKLIST.md`。

## 当前部署状态

- Replit 为**开发环境**。
- 阿里云 / `ouleimao.top` 为**生产方向**。
- 微信真实测试必须等生产 HTTPS 与回调地址稳定后进行。

## 视觉规则

- 主色：`#1677FF`（主蓝）/ `#FF7A00`（交易橙）/ `#52C41A`（成功绿）/ `#FF4D4F`（危险红）；白底 + 浅灰。
- 主操作用橙色；CSS 类：`.btn-orange` `.badge-success` `.badge-warning` `.badge-danger` `.badge-info` `.badge-default`。
- ❌ 不做黑金 / 暗色 / 赛博 / 紫色渐变 / 全黑按钮科技风。
- 不再做一元体验区；资源库保留。

## 当前不做

- 新手成长值 / 一元体验区 / 积分 / 代币 / 钱包
- 假托管 / 假分账
- 页面继续乱扩 / 新增无关功能

## 前后台分离

- 普通用户**不能**看到任何后台入口（侧栏 / 页脚 / 弹层均无）。
- `/admin/*` 仅给创始人 / 管理员（`role in (admin, super_admin)`）。
- 所有 `/api/admin/*` 路由强制 `requireAdmin`，未登录返回 401。
- 旧路径 `/admin/admin/*` 自动 redirect 到 `/admin/*`。

## Stack

- pnpm workspaces · Node 24 · TypeScript 5.9
- 后端：Express 5 + PostgreSQL + Drizzle ORM + Zod
- 前端：React + Vite + Wouter + TailwindCSS + shadcn/ui
- 构建：esbuild

## Artifacts

- `artifacts/ai-jie-dan` — 主前端（preview `/`）
- `artifacts/api-server` — API 服务（`/api/*`）

## 关键命令

- `pnpm run typecheck` — 全仓 typecheck
- `pnpm --filter @workspace/api-spec run codegen` — OpenAPI 重新生成
- `pnpm --filter @workspace/db run push` — DB schema 推送（仅开发）
- `node scripts/audit-routes.mjs` — 路由可达性巡检
- `node scripts/audit-buttons.mjs` — 按钮反馈巡检（输出 `logs/button-audit-report.md`）
- `pnpm --filter @workspace/scripts run admin:inspect` — 后台巡检包
- `ADMIN_TEST_EMAIL=xxx ADMIN_TEST_PASSWORD=xxx pnpm --filter @workspace/scripts run test:admin-smoke` — 后台冒烟截图

## 版本常量唯一来源

- 前端：`artifacts/ai-jie-dan/src/lib/version.ts`（4 个常量）
- 后端：`artifacts/api-server/src/routes/{system,admin-v72,admin-founder}.ts` 顶部 `VERSION` / `APP_VERSION`
- ❌ 禁止在用户可见页面硬编码版本号，必须 `import { APP_VERSION_LABEL } from "@/lib/version"`

## 最近 3 个版本关键摘要

- **V8.3-I.1 微信回调身份最小加固**：notify 入口新增两道前置闸门 —— (1) `Wechatpay-Serial` 头必须 === `WECHAT_PAY_PUBLIC_KEY_ID`（公钥模式身份；缺失/本地未配置/不一致 → 401 拒绝，先于验签/解密/入账）；(2) 解密后严格校验 `appid/mchid/out_trade_no/amount.total`（任一缺失或不符 → 400 拒绝，绝不调用 `markWechatOrderPaid`）。`wechat.ts` 新增 `getWechatPublicKeyId()` + 两个纯函数 `checkWechatpaySerial()`/`checkWechatNotifyIdentity()`（含 reason 枚举，脱敏日志）；`WECHAT_PAY_PUBLIC_KEY_ID` 纳入 `WECHAT_FIELDS`（dev 未设 → configured=false，新增缺口项）。14 项定向验证全过（`verify:wechat-guard`）。不动 DB schema / `markWechatOrderPaid` CAS / 订单状态机 / 金额计算 / 支付宝代码与回调 / 后台权限 / 前端支付流程与视觉 / Native 下单业务流。无生产部署、无真实密钥、无真实支付。
- **V8.3-I 微信支付第一阶段**：渠道安全隔离（`ALIPAY_ENABLED`/`WECHAT_PAY_ENABLED` 独立开关，env 未设安全失败 false，`isAlipayEnabled()/isWechatPayEnabled()=isPaymentEnabled()&&各自flag`）；支付宝新建支付安全暂停（`ALIPAY_DISABLED`，notify 回调不动）；前端支付页翻转为微信 Native 扫码主线（桌面+移动统一二维码、轮询 `sync-wechat`、CTA 橙色），支付宝入口改「暂时维护」灰态。create-payment 加渠道级 503 早拒。architect 评审 PASS（P0=0/P1=0），P2「似死按钮」已修（modeBanner 改以 wechatReady 判定）。不动订单状态机/DB schema/后台权限/历史数据。
- **V8.3-H 微信 Secret 名称对齐**：只读核查 `wechat.ts` 实际读取的 7 个 env 名称；确认 `PRELAUNCH_CHECKLIST.md` 中两处错误（`WECHAT_PAY_MCHID`→`WECHAT_PAY_MCH_ID`，`WECHAT_PAY_CERT_SERIAL`→`WECHAT_PAY_CERT_SERIAL_NO`）；实际缺口从文档误报的 4 项修正为真实缺 2 项；仅改文档，零代码改动。
- **V8.3-G1 预算展示防御修复**：在 `lib/money.ts` 新增 `formatBudget(task)` 函数；10 处受影响文件全部改用统一函数；彻底消除 fixed+null 时出现「¥undefined」的展示漏洞。不改支付 / 订单 / 后台权限 / 数据库结构。

## 上线前必查（SMTP）

1. 生产必须配置 `SMTP_HOST/PORT/USER/PASS/FROM` 五项；后台「系统健康」→ Email 应显示「已配置」。
2. `SMTP_PASS` 用邮箱授权码（非登录密码）。
3. 生产 `NODE_ENV=production`，验证码不再打印日志（代码已 `if(isDev)` 守护）。
4. 上线后注册新账号 + 走忘记密码流程，确认真实收信。

## 每次开发前必须列 6 点

1. 本次新增什么
2. 本次修复什么
3. 本次不动什么
4. 是否影响视觉规范
5. 是否影响交易规则
6. 是否影响后台权限

## 全局禁止

- ❌ 删除 `conversations` / `messages` / 交付记录 / 上传素材引用 / `user_sessions`
- ❌ 改首页第一屏（hero）和主视觉
- ❌ 未明确进入支付阶段时接入真实支付 / 托管 / 提现
- ❌ 大范围业务代码重构 / 无关优化
- ❌ 删除真实用户内容 / 伪造成交数据
- ❌ 接入移动 App / 小程序 / 第三方平台
- ❌ 仅改版本号而不修真实功能

## 已知待修问题（简表）

- 部分按钮点击无明确反馈（loading/toast/确认）需逐页审计
- `/my/content` 编辑/隐藏/删除需真实点击验收
- 私聊入口在 5 详情页之外可能仍有遗漏
- ✅ **drizzle-kit push 地雷已拆**：`paymentOrdersTable.uqSourceMessageId` 已从 `uniqueIndex(...)` 改为 `unique(...)`，与线上 DB 的 UNIQUE 约束（contype `u`）对齐，下次 `db push` 不会再尝试破坏性重建。（`uqOutTradeNo` 线上为普通 unique index，schema 保持 `uniqueIndex` 即正确，无需改。）

## 关键文档

- `docs/CHANGELOG.md` — 全量历史变更（V5.9 → V8.2 归档）
- `docs/CURRENT_STATE.md` — 模块状态总览
- `docs/WECHAT_PRODUCTION_CHECKLIST.md` — 微信支付上线生产清单
- `docs/WECHAT_MODE_A_AUDIT.md` — 微信 Mode A 审计
- `docs/ALIPAY_PRODUCTION_CHECKLIST.md` — 支付宝上线生产清单
