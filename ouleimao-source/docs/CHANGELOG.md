# AI接单广场 · 变更历史 (Changelog)

> 当前版本见 `replit.md`。本文件归档 V5.9 → V7.3.2 全量历史，仅追加，不再删除。
> V7.3.3 起的新版本变更也会追加到本文件顶部。
> V8.3-C2 起，V7.6 → V8.2 的详细版本摘要从 `replit.md` 归档至此（仅追加，不删除）。

---

## V8.1-D2.1 保证金截止时间修正 + forfeited 语义限定

- 确认保证金截止时间全局均为 24h（无 48h 逻辑）。
- `buyerPaymentDeadlineAt` 补写（与 `providerDepositDeadlineAt` 同源，均为 selectedAt+24h）。
- schema `payments.ts` status 注释明确：`forfeited` 唯一合法触发条件为「已缴纳(held)后经后台仲裁扣除」，禁止 not_paid/pending → forfeited。
- 前端已超时显示「已超时未缴」而非「已扣除」。
- **验收**：typecheck 0 错误。

## V8.1-D2 选中方案后生成保证金记录 + 待缴状态展示

- DB migration 0006 执行：`provider_deposits` +6 字段（applicationId/orderIntentId/paymentOrderId/payDeadlineAt/expiredAt/expireReason）；`order_intents` +4 字段（providerDepositId/providerDepositStatus/providerDepositDeadlineAt/buyerPaymentDeadlineAt）。
- schema 同步更新；select-proposal 事务内自动 insert `provider_deposits` + update `order_intents`（status=not_paid / deadline 24h）。
- payout.ts 返回新增关联字段；订单意向详情页 DepositStatusCard（买家/服务方双视角 + 倒计时 + 待缴/超时/已缴各状态）。
- 私信 LiveOrderCard 新增保证金状态行（按 orderIntentId 懒查询）；我的保证金页全量重写（DepositCard 含倒计时）。
- **验收**：typecheck 0 错误（api-server / 前端）。

## Bug 修复报告（V8.1-D2.4 全面审查轮次）

> 执行时间：2026-06-06

- **修复**：前端 queryFn 无 `r.ok` 保护（tasks/detail、my/tasks、orders/detail、profile 共多处，错误响应被当数据导致 `.filter/.map` 崩溃白屏）；`my/tasks.tsx` fetch 补 `credentials:"include"`；`applications.ts` 投方案新增 `isClosed` 服务端校验（task.isClosed=true → 400「该需求已关闭招募」）。
- **DB 修复**：11 个任务 `is_closed=true` 且 `status='招募中'`（cancel 流程未同步重置 is_closed）→ 批量重置 false；Application #6 悬空「已被选择」→ 置「已失效」。
- **不动**：支付签名、notify、payment_attempts、payment_orders、settlement、provider_deposits、首页主视觉、后台权限。
- **验收**：全仓 typecheck 0 错误；DB 一致性 5 项检查全 0；关键页面未登录态 console 无 TypeError（仅预期 401/404）。
- **遗留**：真实支付宝端到端、微信支付（缺 WECHAT_PAY_APP_ID）、真实保证金缴纳状态机、生产环境验证、双角色全路径权限回归、移动端 390px 截图、邮件真实发送均未覆盖。

## V8.0-H 服务方主页已完成案例展示

- 新增 `GET /api/users/:id/completed-cases`：返回服务方最近 20 条 released 订单的脱敏案例（paymentOrderId/taskTitle/taskCategory/completedAt/rating/reviewSnippet/isTaskVisible）；任务已删/隐时标题用「已完成一笔订单」。
- profile.tsx 新增「案例 (N)」Tab。
- **脱敏规则**：不展示买家姓名/头像/联系方式/聊天/交付文件/订单金额/争议；只展示 escrowStatus=released 订单。
- **不变**：支付/状态机/评价提交规则/首页/后台权限。

## V8.0-G 订单评价闭环

- 新增 `reviews.ts`：`GET/POST /api/payment-orders/:id/review`（requireAuth / 买家校验 / escrowStatus=released / 防重复 / rating 1-5 / content 5-500 字 / notify 服务方）。
- migration 0005：`reviews.(order_id, reviewer_id)` 唯一索引（已执行）。
- `/my` 端点批量查 `hasReview`（仅买家 + released，无 N+1）；payment-detail / my-payment-orders 展示评价入口与状态。
- **不变**：首页 hero、交易状态机、支付签名/notify、结算逻辑。

## V7.8-H1 作品橱窗 + 发布模板 + 服务字段扩展

- 新增作品橱窗浏览页 `pages/works/index.tsx`（类型筛选 / 卡片网格 / 「找TA做类似作品」→ profile / 发布作品入口）；`/works` 路由改为组件。
- services 表 +3 列：`notIncluded`/`commercialAllowed`/`afterSaleNote`；services PATCH + 编辑页 + 详情页同步展示。
- works-showcase 列表接口 join 用户表返回 `ownerNickname`/`ownerAvatar`。
- publish.tsx 新增 3 模板 + 8 枚快捷模板 chip；home.tsx 新增「如何保障交易」3 步骤 + 新手入口双栏。
- **不变**：首页 hero、交易状态机、支付签名/notify、settlement 逻辑。

## V7.8-G1.1 后台冒烟硬守卫 + 结算基准修正 + 移动端

- `admin-smoke.ts` 重写：缺 ADMIN_TEST_EMAIL/PASSWORD 立即 exit(1)；登录后断言不在 /login；6 页 × desktop/mobile 共 12 张真实截图。
- `admin-settlements.ts`：`settleWaitDays` 等待期基准从 `paidAt` 改为 `releasedAt`；强制 `escrowStatus="released" && releasedAt 存在` 才能创建结算单；settlement.paid 禁止手动写入。
- payment-orders / reports / audit-logs 后台页新增手机端卡片双布局（min-h 44px）；audit-logs 补「快照」列。

## V7.8-G1 结算参数真实生效 + 巡检脚本

- 新增 migration `0001_settlements_and_audit_columns.sql`（幂等可重跑）；新增 `admin-inspect.ts` 巡检 + `admin-smoke.ts` 截图脚本。
- `admin-settlements.ts`：`platformFeeRate`（万分之）参与费用计算，`settleWaitDays` 控制等待期，`autoSettleEnabled` 控制初始 status；新增 `POST /api/admin/settlements/create-for-order`；settlement.paid 仍只能由真实打款成功后系统写入。
- settings.tsx 新增结算参数卡片（标「真实生效」）；AdminLayout 手机端 Sheet 抽屉 + 底部快捷导航（按钮 ≥44px）。
- **不变**：首页主视觉、首页 hero、交易状态机、支付签名/notify、settlement.paid 写入逻辑。

## V7.7-D 统一内容审核

- 后台新增「全部内容」页 `/admin/content`；新 API `GET /api/admin/content-unified`（type/status/page/q 筛选，覆盖 task/post/service/work/media 5 种）+ `POST .../:type/:id/action`（hide/restore/flag_violation + 审计）。
- 媒体展示 sourcePage 来源关联 + 缩略图 + 查看前台 + 违规填理由；全部接口 requireAdmin。
- **验收**：typecheck 0 错误。

## V7.7-C / C1 交易通知邮件化 + 验收

- email.ts 新增 `sendTransactionEmail` + `getBaseUrl`；notify.ts 新增 `notifyWithEmail` + `sendNotificationEmail`；payment-orders/applications/order-intents/reports 全节点补发邮件；notifications.tsx linkFor 新增 payment_order/report；settings.tsx 邮件通知偏好卡片。
- C1：notify console.error→logger.error；通知 type 统一为正式枚举 "order"/"report"（去 as any）；新增 dev-routes.ts（仅 dev：test-email/test-notify/recent-notifications）。
- **验收**：真实邮件发送服务器日志确认；通知写入 type 验收通过；typecheck 0 错误。

## V7.7-B / B6-FIX 支付宝 H5 真实接入 + escrowStatus 标准

- `alipay.trade.wap.pay` 手机网站支付下单（纯 Node.js crypto RSA2 签名，零外部 SDK）；notify 真实验签 + 金额校验 + 幂等；outTradeNo `PO{id}-{ts}` 写库 + 双路查找兜底；return_url `/orders/pay-result`（轮询 30s）；PAYMENT_ENABLED=true / PAYMENT_MODE=production。
- B6-FIX：支付宝付款成功 → `paymentStatus=paid` + `escrowStatus=not_started`（非 holding）；refund-request 守卫新增 not_started 允许态（修复买家付款后无法退款）；refund-action 回退改 not_started；payment-orders.tsx 幽灵状态统一替换为真实 holding；文案去「托管」。
- 微信支付当时暂缓（缺 WECHAT_PAY_APP_ID）。

## V7.7-A 支付配置体检

- 支付宝 6 项 + 微信 6 项逐一体检；字段中文标注；notify_url HTTPS 检查；Replit 临时域名警告；PAYMENT_ENABLED/PAYMENT_MODE 状态显示；接入准备清单；paymentSafety 安全横幅；用户侧支付按钮仍 disabled，不发起真实付款。

## V7.6-C2-A1 交易状态约束

- 报价 24h 有效期；选中方案自动关闭需求（isClosed=true）+ 其他方案批量失效；订单意向双方确认取消流程（申请→对方确认，reason≥5 字）；取消后任务恢复招募 + isClosed=false；双方通知 + user_activity_logs 审计。
- **遗留**：延期协商、信用分扣减、保证金冻结/释放（待支付阶段）；支付接入前不做金钱处罚。

## V7.6-C2-B / B1 邮箱验证注册 + 验收修复

- 邮箱注册需验证码（6 位/10min/5 次错误上限）；忘记密码邮箱找回（3 步向导）；邮箱唯一性约束（DB partial unique index）；发码频率限制（60s/次，10 次/h）；后台显示邮件服务配置；开发模式验证码打印日志；SMTP 环境变量配置。
- B1：修复验证码查询顺序（isNull+desc）；大写邮箱登录 toLowerCase；生产 SMTP 未配置错误信息；合法长邮箱被误拒（≤254 chars）；send-email-code 限流顺序（先查邮箱存在性再扣限频）；16 检查点全量通过。

---

## V7.3.3 上下文瘦身 + 全站交互基础修复

- `replit.md` 大幅瘦身（232 → ~80 行），只保留：项目定位 / 核心流程 / 视觉规范 / 前后台分离 / 当前版本 / 已完成简表 / 待修清单 / 6 点开发前清单 / 全局禁止。
- 新增 `docs/CURRENT_STATE.md`（本文档）：模块状态总览 + 待验收清单 + 硬性禁止。
- 新增 `docs/CHANGELOG.md`：归档 V5.9 → V7.3.2 全量历史。
- 新增 `scripts/audit-routes.mjs`：纯 fetch 路由可达性巡检（前台 24 + 后台 23 + 双 admin 探测 2）。
- 新增 `scripts/audit-buttons.mjs`：静态扫描 .tsx 文件中可疑无反馈按钮、相对 admin 路径、危险按钮无确认 → `logs/button-audit-report.md`。
- 全站版本统一 V7.3.2 → V7.3.3（lib/version.ts + 3 处后端 VERSION + 11 处用户可见文案）。

---

## V5.9.2 资金归属 + 并发安全 + 行为日志

- 钱包 `/api/wallet` 与 `/api/wallet/transactions` 全部 `requireAuth` + `req.user.id`，前端钱包页加"资金功能内测中（模拟数据）"醒目说明
- `POST /api/applications/:id/select` 全程 `db.transaction()` 包裹（校验+方案/任务状态翻转+创建意向+双边通知），任何一步失败整体回滚
- 新增 partial unique index `uniq_active_order_intent_per_task`：同一 task_id 下活跃状态(待确认方案/待付款托管/已转为正式订单) 只允许一条意向，事务捕获 23505 → 409
- 新增 `user_activity_logs` 表 + `logActivity()` helper（`artifacts/api-server/src/lib/activity.ts`），与 admin `audit_logs` 分离；收口动作：task.publish / task.clarify / application.submit / intent.create / intent.confirm / intent.cancel / message.risk_block / report.submit / provider_application.submit / works_showcase.publish
- `POST /api/reports` 加 `requireAuth` + 用 `req.user.id`（修复硬编码 reporterId:1）
- 示例徽统一：AI 广场卡片显示「官方示例」、创作者列表/创作者主页示例数据显示「示例」/「示例资料，仅供参考」横幅
- 25 项 E2E 全绿（含并发 select 仅一胜出、DB 唯一约束触发、活动日志写入、cancel 回滚）

## V5.9.1 端到端验收稳定性

- 修复 `tasks.ts`：`POST /tasks` 与 `GET /tasks/my` 加 `requireAuth`，移除硬编码 `publisherId:1`；澄清记录 `POST /tasks/:id/clarifications` 也改 session uid
- 修复 `orders.ts`：所有 GET 加 `requireAuth` + 买家/卖家/管理员鉴权（堵 IDOR），`/orders` 列表用 session uid
- 修复 `order-intents.ts` cancel 路径：取消时同步回滚 `applications.status="待审核"` + `tasks.status="招募中"`，避免任务卡死
- E2E 验证：32 用例覆盖发布/方案/选择/确认/取消/双边通知/admin 跟进/私信风控/状态机/IDOR，全部绿

## V5.9 真实交易闭环

- 表：复用 `applications` 作为方案；新增 `order_intents`（buyerId/creatorId/taskId/proposalId/status…）；`provider_applications.user_id` 列作为创作者→User 稳定外键
- 闭环：买家看 `/tasks/:id` → 选择方案 `POST /api/applications/:id/select`（服务端校验：仅发布者、同任务唯一、状态机）→ 自动创建/复用 conversation + 双边通知 → 跳转 `/order-intents/:id` → 买家可 confirm（待确认方案→待付款托管）/双方可 cancel（终态拒绝）
- 创作者侧 `POST /api/tasks/:id/applications` 现在强制 `requireAuth`，applicantId=session、不能给自己的任务投、状态非"招募中"拒绝、一人一单
- 新接口：`/api/creators`(?skill=&recommended=)、`/api/creators/:id`、`/api/cards`、`/api/order-intents/my`、`/api/order-intents/:id`(GET/PATCH)、`/api/admin/leads`(GET/PATCH 写 audit_logs)、`/api/admin/proposals`、`/api/notifications/unread-count`、`/api/notifications/:id/read`
- 前端新页面：creators / cards 列表+详情、order-intents/detail、my/intents、admin/leads；tasks/detail.tsx 新增"选择此方案"+myProposal 分支+方案表单(planNotes/needBuyerProvide/allowShowcase)+风险提示

## V6.6.1 + 创作者信任轻徽 / 接单名片成功页 4 步引导

- `creators/index.tsx` 卡片名字下方新增 4 类信任轻徽：「真实创作者」(c.userId)、「资料完整」(skills/expertise + portfolio/works 任一)、「已上传作品 N」(workCount>0)、「内测推荐」(isHomeRecommended)；徽源真实，不做等级系统。
- `cards/post.tsx` 提交成功页加「想获得更多展示？」黄边卡 + 4 步引导（完善接单名片 / 上传作品截图 / 发布 1 元内容 / 去 AI 广场提交方案）+ tip：「资料完整、作品清楚、活跃沟通的创作者，内测期更容易获得展示机会」；底部 CTA：返回我的 / 看其他创作者。
- `home.tsx` LOW_THRESHOLD_TOPICS 6 项命名按 spec 微调：苹果手机下载 AI 软件教程 / 安卓手机下载 AI 软件教程 / OpenClaw 安装步骤 / AI 视频提示词包 / 梦境成片模板 / 小红书选题包。

## V6.6.1 首页 3 频道 / 媒体上传 / 去链接红字 / 发布弹层重排

- 首页 (`pages/home.tsx`)：顶部 4 频道 → 3 频道（删「首页」），3 项加 `font-extrabold text-base md:text-lg`、纯文字无图标；新增「热门方向」横条 ≤5 项药丸；用「低门槛 AI 内容」(6 项功能入口 + 2 按钮：进入 1 元专区 / 我也要发布内容) 替换「1元专区精选」；新增「最近大家在发布什么」(realList=非官方示例优先，fallback ≤3 条 `isOfficialExample` 并打蓝标)；新增「创作者怎么开始接单」3 步轻引导；想象成片轻入口去除 emoji，改 `tag` + 纯文字。Hero 第一屏不动。
- `imagination.tsx` 重写：去除 Sparkles / ArrowRight / `it.emoji`，闲鱼黄轻交易风。
- 新组件 `components/MediaUpload.tsx`：本地 base64 预览（图片 ≤4MB / 视频 ≤20MB / 默认 6 项），含醒目「内测期素材上传能力完善中」说明；后端持久化上线后再切真上传。
- 4 处发布表单接入 MediaUpload，参考链接降为可选补充：
  - `publish.tsx` 参考素材区（去红字，加 MediaUpload + 可选「参考链接」）
  - `cards/post.tsx` 作品/案例素材（去红字，必填条件改为「至少 1 项媒体或链接」；仅有媒体时 portfolioLinks 自动填占位文案以兼容现有后端 `submissions.ts` 必填校验）
  - `works/post.tsx` 作品素材（去红字 + MediaUpload）
  - `resources/post.tsx` 资料素材（去红字 + MediaUpload）
- `MainLayout.tsx` PublishModal 重排：第一行「发 AI 需求」`w-full p-5`大卡片占满 + 主橙底 + `font-bold text-lg`；第二行 `grid-cols-2`「发接单名片」+「发 1 元内容」并列。
- `publish.tsx` 发布成功页 4 个 CTA：去 AI 广场看看 / 继续完善需求 (`/tasks/:id`) / 分享给创作者 (Web Share API + 剪贴板回退) / 回到首页；保留底部「再发一个需求」。
- `my/index.tsx` 创作者视角 Card 上方新增「想接单赚钱？4 步开始」高亮黄边卡：创建接单名片 → 上传作品 → 发布 1 元内容 → 查看我提交的方案。
- `lib/recommended-tags.ts` 删 `URL_RISK_NOTICE` 导出；3 处 import 全部清理；前台不再出现「外部链接存在安全风险」红字（rg 全仓 0 命中），后台审核能力不动。
- 验证：`pnpm --filter @workspace/ai-jie-dan exec tsc --noEmit` 通过；首页截图渲染正确（3 频道加粗放大 / 热门方向横条 / 低门槛 AI 内容卡 / 真实需求模块）。

## V6.6 首页收口 + 发布瘦身 + 国内化标签

- 首页 (`pages/home.tsx` 676→约 250 行)：删 hero 搜索栏 / 删「不同人群」/ 删 PAIN_POINTS、TRENDING、CIRCLE_HOT、CREATOR_SKILLS、TEMPLATES、ZONES；新增 4 频道纯文字导航 (首页 / 1 元专区 / 想象成片 / 服务包) + 1 元精选 + AI 广场需求 + 想象成片轻入口 + 服务包轻入口。Hero 第一屏主文案不动。
- 1 元专区：`/resources/*` → `/one-yuan/*`（旧路径保留兼容）；`pages/resources/index.tsx` 标题改"1 元专区 · 低门槛体验"，加"可收藏 / 查看说明 / 站内联系"说明；`MainLayout.moreItems` 与首页都指向 `/one-yuan`。
- 发布弹层 `PublishModal` 精简到 3 项：发 AI 需求 / 发接单名片 / 发 1 元内容（圈子帖在 `/circle` 内发，作品橱窗在 `/my` 内发，服务包在 `/my/services` 内发）。
- 国内化推荐标签 (`lib/recommended-tags.ts`)：22+ 中文标签 (AI 视频 / AI 图片 / AI 写作 / AI 工具安装 / AI 自动化 / AI 头像写真 / AI 短剧 / AI 数字人 / AI 配音 / AI 剪辑 / AI 绘本 / AI 资料整理 / AI 商家宣传 / AI 小红书内容 / AI 抖音内容 / AI 办公提效 / AI 客服 / AI 知识库 / AI 教程 / 远程协助 / 想象成片 / 梦境成片 / 故事成片) + ADVANCED_TOOL_TAGS（ComfyUI/Sora/Dify…）+ URL_RISK_NOTICE 文案。
- AI 广场 (`tasks/index.tsx`) + 发需求 (`publish.tsx`) CATEGORIES 加"其它/不确定"。
- `publish.tsx`：5 项「合作要求」从默认展开改为 `<details>` 折叠；参考链接区加风险提示。
- `cards/post.tsx` 大瘦身（544→约 200 行）：删昵称输入（用 `user.nickname`）/ 报价范围 / 保证金开关 / contactWechat·Phone·Email；合并「擅长方向 + 技能」→单一「擅长标签」(推荐 + 进阶折叠 + 自定义)；可接任务类型改 `CustomTagsInput`；作品链接区加 URL 风险提示；底部加站内私信合规提示。后端 schema 字段保留兼容（client 传空/默认值）。
- `works/post.tsx`：使用工具改 `CustomTagsInput`；作品链接加 URL 风险提示；TYPES 国内化。
- `my/edit.tsx`：AI_TOOL_TAGS 拆为推荐 (RECOMMENDED_TAGS) + 折叠的进阶 (ADVANCED_TOOL_TAGS) + 自定义。
- 后台 mock 内容清单 (`admin/tasks.tsx`)：加「仅看官方示例」复选框 + 任务行标"示例"徽。
- 验证：`pnpm --filter @workspace/ai-jie-dan run typecheck` 通过；首页 / `/one-yuan` / `/cards/post` 截图渲染正常。

## V6.0 内测上线准备版

- 后端
  - `lib/db/schema/tasks.ts` 新增 `is_official_example`；`lib/db/schema/feedbacks.ts` 新表（type/content/contact/relatedPage/status/adminNote/userId）
  - `routes/feedbacks.ts`：POST `/api/feedbacks`（匿名/登录均可，5–2000 字 + 类型白名单）、GET `/api/feedbacks/mine`(requireAuth)、GET/PATCH `/api/admin/feedbacks`（用 `requireAdmin` 兼容 super_admin，PATCH 同步写 audit_logs）
  - `routes/system.ts`：GET `/api/system/health`（公开，生产环境只返回最小化 ok/version/timestamp，开发/preview 返回完整 checks）；GET `/api/admin/ops-summary`（requireAdmin，待办+今日新增 8 项汇总）
  - `routes/admin.ts` `/admin/stats.pendingFeedbacks` 改为真实 count；`routes/tasks.ts` `enrichTask` + `/tasks/:id` 透传 `isOfficialExample`
- 前端新增/重写
  - `/beta` 内测说明 + 系统健康卡（公开端点驱动）；`/terms` 用户协议 9 节；`/privacy` 隐私政策 10 节
  - `/rules` 总览 + `/rules/:topic` 详情共 7 主题（trade/private-deal/refund/deposit/creator/buyer/content）
  - `/qa/mobile-checklist` 移动端手测清单（7 组 22 条 + 进度条）
  - `/feedback` 真 POST 提交闭环 + 协议链接；`/guide` 4 角色卡；`/support` 5 类 FAQ + 搜索
  - `/admin/feedbacks` 反馈管理（按状态过滤、PATCH 处理）；`/admin/dashboard` 重写：系统健康 + 内测运营清单 + 关键统计
- 全站标识
  - `MainLayout` footer 改「关于内测」列、V6.0 内测版（金棕）、协议链分离到 `/terms` `/privacy`
  - `AdminLayout` 侧栏加「用户反馈」入口、头部加 V6.0 内测徽
  - `tasks/detail.tsx` 顶部「官方示例」蓝 banner（task.isOfficialExample 透传）
  - `order-intents/detail.tsx` 顶部内测黄 banner
  - `login.tsx` 加「即表示同意 用户协议 + 隐私政策」+「内测说明」入口
- 数据
  - 已 SQL UPDATE id=1..4 标记 is_official_example=true
- 验证
  - tsc --noEmit 前后端均通过；公开页 + 反馈 POST + 任务"官方示例" + 健康端点 + admin 401 鉴权 全部 E2E 通过

## V7.3.1 真实编辑能力 + 私聊入口前端覆盖

- **后端**：`PATCH /api/tasks/:id` 加 `mediaIds` 字段处理（import + 调用 `sanitizeOwnedMediaIds(b.mediaIds, req.user!.id)`），与 services/resources PATCH 三家齐全。announcements 已确认全部写 audit_logs（create/update/delete），DB 实测 3/1/3 条。
- **新组件**：`components/ContactButton.tsx` — 复用私聊按钮，POST `/api/conversations/start` (`targetUserId`)。覆盖 5 类边界：未登录→`/login?next=`、自己→灰禁徽、官方示例→灰禁徽、loading→禁用+「正在创建会话...」、失败→红 toast。成功 navigate `/messages/${conv.id}`。
- **5 detail 页接入 ContactButton**：`tasks/detail`(2 处：方案行私信申请人 + sticky 私信买家，传 `isOfficialExample`)、`services/detail`(sticky 加私信创作者)、`resources/detail`(owner 卡)、`cards/detail`(私信聊聊)、`circle-detail`(作者私信，过滤 isOfficial 与自己)。
- **3 个真实编辑页**：`pages/tasks/edit.tsx` + `pages/services/edit.tsx` + `pages/resources/edit.tsx`，全字段 useQuery 拉数据→useState 回填→PATCH 保存→invalidate→toast→跳详情。共同护栏：未登录跳 login、非 owner 友好拒绝、`isOfficialExample` 不可编辑。复用 `MediaUpload` + `CustomTagsInput`。
- **App.tsx 路由**：`/tasks/:id/edit` / `/services/:id/edit` / `/resources/:id/edit` 三条挂在各自 `:id` 之前避免抢匹配。`my/content.tsx` tasks 行「查看 → /tasks/:id」改回「编辑 → /tasks/:id/edit」，services/resources 行加「编辑」按钮指向 `/:type/:id/edit`。
- **资源类型对齐**：`resources/edit.tsx` TYPES 改为后端 RESOURCE_TYPES 完全一致 10 项（教程/需求模板/分镜模板/提示词包/选题包/避坑清单/工具清单/接单手册/工作流模板/案例拆解），避免提交 400。
- **E2E 验证**：A=admin/admin123(id=8) + B=testuser01/test123(id=9) + 匿名。POST /api/conversations/start B→A 返回 `{id:14,reused:true}`；自发自 401 `不能给自己发起会话`；匿名 401。匿名 GET tasks/resources/services 列表 200。PATCH task 54 真实落库（title/category/deliveryDays/mediaIds 全字段持久化，read-back 验证）。
- 双 typecheck（api-server + ai-jie-dan）全绿。

## V7.2.1 圈子隐藏权限收口 + 列表/详情计数一致

- **权限漏洞修复**：`circle_posts` 新增 4 列 `hidden_by_admin / hidden_by / hidden_at / hidden_reason`（drizzle 交互 prompt 受阻，改用 `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` raw SQL 落库）。`PATCH /api/circle/posts/:id`：作者对 `hiddenByAdmin=true` 帖子**禁止任何状态变更**（hide/unhide/delete 全部 403），杜绝「先 hide 覆盖 hiddenByAdmin=false 再 unhide」的绕过路径。同时把最终 UPDATE 改为**原子条件写**：非管理员 `WHERE id=? AND hidden_by_admin=false`，影响行数=0 直接 403，杜绝 TOCTOU 并发竞态。
- **隐藏内容信息泄露修复**：`GET /api/circle/posts?includeHidden=1` 之前匿名/普通用户也可枚举所有 isHidden 帖。现在改为 `attachUser` + 仅当 `isAdmin` 时才认 includeHidden 参数，其余强制只看可见帖。验证：匿名/普通账号 includeHidden=1 拿到 0 条 isHidden 帖，admin 仍可拿到。
- **列表↔详情计数一致**：`GET /api/circle/posts` 与 `/circle/posts/mine` 全部用 `db.select + count() + inArray` 对 `circle_likes / circle_favorites / circle_comments(is_deleted=false AND is_hidden=false)` 三联批量真实统计（替代之前 `circle_posts.likes/replies` 冗余字段），与详情 `getEnrichedPost` 同口径。**踩坑**：drizzle sql 模板里 `ANY(${ids})` 会展成多 `$N` 参数与 PG `ANY` 不兼容（首次跑 list 直接 500），必须改 `inArray()`。
- **前端**：`circle-detail.tsx` 顶部红「已被平台隐藏」徽 + 黄底 banner 显示 `hiddenReason`；作者侧把「恢复」按钮换成 disabled「平台隐藏，作者无法恢复」。`my/content.tsx` PostsList 在 `hiddenByAdmin` 行显示「平台隐藏」徽并隐藏恢复/删除按钮。
- **守住护栏**：`auth.ts /change-password` 仅 verifyPassword + 写新 hash，**未触碰 user_sessions**；改密前后 user_sessions 计数 58→58 不变，原 cookie 继续 200。`conversations / messages / uploads_media / orders` 4 张业务表全程未删未改。
- **E2E 真实点击 19 项全绿**（admin/admin123 + testuser01/test123）：admin hide → 作者 hide 403（绕过封堵）→ 作者 unhide 403 → 作者 delete 403 → 未登录 detail 404 → 作者看到 hiddenReason → admin unhide 清空 → 作者自 hide 时 hiddenByAdmin=false → 作者自 unhide 200 → like/unlike/fav/unfav/comment/delcmt 列表与详情数字 6 组完全一致 → 改密 200 + 同 cookie 仍 200 + user_sessions 58→58 → 匿名 includeHidden=1 漏 0 条 → 普通用户 includeHidden=1 漏 0 条 → admin includeHidden=1 仍可见。
- 双 typecheck 绿（需先 `pnpm run typecheck:libs` 重建 lib .d.ts，因 schema 加了 4 列）。

## V7.2 全平台基础完善（A 后台真实化 + B 我的内容 + C 圈子互动+改密 + D 数据治理与运维文档）

### Batch A · 后台真实化 + 6 组侧栏 + /admin 顶部待处理（10 项）
- 新后端 `routes/admin-v72.ts`，全部 `requireAdmin` + `logAdminAction`：`/api/admin/analytics`（PV/UV/7 日趋势/Top 路径/登录占比）、`/api/admin/system`（V7.2 + secrets 完整性 + DB 用户数 + objectStorage + cookieSecure + rateLimit + backup 建议）、`/api/admin/audit-logs-v2`（管理员动作 + admin 昵称连表 + 按 action/admin/keyword 过滤）、`/api/admin/risk-logs-v2`（私信高/中/低统计 + matchedWords + 双方昵称）、`/api/admin/comments`（圈子评论 + hide/unhide/delete 软操作）、`/api/admin/media`（uploads_media 总量/今日/Top 体积/按类型聚合 + hide/restore）。在 `routes/index.ts` 中**先于** admin.ts/admin-mod.ts 挂载避免冲突；`system.ts` VERSION 升为 `V7.2`。
- 6 个新前端页：`admin/{analytics,system,audit-logs,risk-logs,comments,media,content-reviews}.tsx`，全部 `credentials: "include"`。`AdminLayout.tsx` 重写为 6 组侧栏：运营核心 / 用户与供给 / 内容管理 / 风控与客服 / 财务（待接入支付）/ 系统管理；头部加 V7.2 徽 + 角色身份显示。
- /admin 顶部待处理区已存在（dashboard.tsx founder-summary + PendingCard）。
- 冒烟（管理员 admin/admin123）：6 端点全 200，analytics 165 PV/3 UV 真实，system V7.2 secrets 6/6 全 true。

### Batch B · /my/content 用户内容总览（4 项）
- 新页 `pages/my/content.tsx`：6 标签（AI 需求 / 接单名片 / 服务包 / 1元内容 / 作品橱窗 / 圈子帖子），按 tab lazy-fetch 复用现有 5 个 mine 端点（`/tasks/my`、`/works-showcase/mine`、`/services/mine/all`、`/resources/mine/all`、`/my/card`）+ 新增 `/circle/posts/mine`；圈子卡内联隐藏/恢复/删除操作。`my/index.tsx` 创作者视角下加「我的内容」入口，`App.tsx` import + 路由 `/my/content` 挂载。
- 后端补 `GET /api/circle/posts/mine`：返回作者的全部非删除帖子 + 真实 likeCount/favoriteCount/commentCount（用 ANY+GROUP BY 一次拉齐）。**关键**：注册位置必须在 `/circle/posts/:id` 之前，否则 `/mine` 被 `:id` 抢匹配返回 400。
- 冒烟：5 个 mine 端点 + /circle/posts/mine 全部 200。

### Batch C · 圈子完善 + 真通知 + /my/security 改密（6 项）
- `circle-interactions.ts`：getEnrichedPost 已用真实 likes/favorites/comments 三联 count（V7.1 已落地，本批保持）；新增 `DELETE /api/circle/comments/:id`：作者/管理员软删 + `circle_posts.replies - 1`（GREATEST 防负），写 `user_activity_logs`。
- 通知扩展（增量到 10 类事件全覆盖）：`circle.comment` 时通知帖主（content 截前 50 字）、`circle.like` 时通知帖主（含帖标题前 30 字）；其余 8 类已有：`task.publish`/`application.submit`/`intent.create`/`intent.confirm`/`intent.cancel`/`message.risk_block`/`comment.delete`/`admin.reply`。
- 新端点 `POST /api/auth/change-password`：`limiters.authStrict` + `attachUser`，验证 `verifyPassword(old) == true`、新密 ≥6 位、新旧不同；写 `passwordHash`（bcrypt）。
- 新页 `pages/my/security.tsx`：原密 / 新密 / 确认 三栏 + 显隐切换 + 6 位校验 + 一致性校验 + bcrypt 单向加密说明 + 不影响当前会话提示。`my/settings.tsx` 把「修改密码 暂未开放」徽换成 `<Link href="/my/security">`。`App.tsx` import + 路由 `/my/security` 挂载。
- 冒烟：错原密 → 401 `原密码错误`；正确 admin123→admin1234 → 200 `{ok:true}`；改回 → 200。

### Batch D · 数据治理 10 表 + 4 份运维文档（5 项）
- `admin-data-governance.ts` 在原 7 表基础上新增 3 张表统计：`applications` / `order_intents` / `orders`，达 10 表全覆盖。前端 `admin/data-governance.tsx` 同步加 3 个 StatBlock。隐藏/恢复/删除范围保持仅作用于 `tasks` + `submissions`（业务最敏感、识别口径最清晰），且严格保护 `is_official_example=true` 与真实用户内容；危险删除需输入 `DELETE MOCK DATA`，全部写 audit_logs。
- 仓库根新增 4 份运维文档：
  - `DEPLOYMENT.md` — 9 节：架构 / 前置 / 首次部署 / 域名 HTTPS / 创始人首登 / mock 清理 / 健康检查 / 回滚 / 上线 Checklist
  - `MIGRATION.md` — 8 节：工具 / 开发 push / 生产 generate-migrate / 安全清单 / 6 类常见迁移操作 / V5.9~V7.2 关键变更回顾 / 紧急回滚 / 一致性 check
  - `BACKUP.md` — 8 节：范围 / pg_dump 与平台快照 / 对象存储版本控制 / 频率保留 / 3 类恢复演练 / 自动化 / 月度验证 / 应急通讯
  - `ENV.md` — 8 节：必备 5 个 secrets / 可选 / Replit 自动注入 / 前端 ENV / DB 与对象存储提供商对照 / 安全规范 / 本地启动模板 / 健康检查命令
- 冒烟：`/api/admin/data-governance/stats` 返回 10 张表 JSON（applications:14 / order_intents:6 / orders:4 等真实计数）。

### V7.2 验证总结
- `pnpm --filter @workspace/api-server run typecheck` ✅
- `pnpm --filter @workspace/ai-jie-dan run typecheck` ✅
- 6 个新 admin 端点全 200 真实数据；6 个 /my/content 数据源全 200；改密 401/200/200 往返；data-governance 10 表统计真实
- 共 31 项交付：A 10 + B 4 + C 6 + D 5 + 验证 6

## V8.4-A · 微信平台收付通基础架构（2026-06-12）

### 本次新增
- **DB**：新建 `wechat_sub_merchants` 表（28 列：进件状态机、加密字段 `_enc`、签约 URL、子商户号 `sub_mchid` 等）；`payment_orders` 新增 14 列支撑收付通（`platform_mode / combine_out_trade_no / combine_transaction_id / sub_out_trade_no / ecom_sub_mchid / wechat_transaction_id / profit_sharing_required / frozen_amount_cents / platform_commission_cents / seller_net_amount_cents / profit_sharing_out_order_no / profit_sharing_state / profit_sharing_completed_at / funds_unfrozen_at`）。
- **Lib/db**：`lib/db/src/schema/wechat-ecommerce.ts`（wechatSubMerchantsTable + 完整 Drizzle ORM 映射）；`payments.ts` 同步扩字段。
- **类型 + 配置**：`wechat-ecommerce-types.ts`（SubMerchantStatus / ApplymentState / SignState 枚举 + DTO 接口）；`config.ts` 新增 `isWechatEcommerceEnabled() / isSubMerchantRequired()` + 10 个环境变量定义。
- **适配器**：`wechat-ecommerce.ts` 14 个存根函数（createSubMerchantApplyment / syncApplymentStatus / getSignUrl / reportProfit / unfreezeProfit 等），全部守 `WECHAT_ECOMMERCE_ENABLED=false` 闸门，未接真实微信 API。
- **状态机**：`sub-merchant-state.ts`（5 态：draft → submitted → approved/rejected + account_need_verify；只允许合法跳转，非法跳转抛异常）。
- **强制守卫**：`sub-merchant-guard.ts`（`requireSubMerchant` 中间件；`REQUIRE_WECHAT_SUB_MERCHANT=false` 时直接放行，否则检查进件状态机是否 `approved`）。
- **后端路由**：`sub-merchant.ts`（`/api/sub-merchant` CRUD 6 端点：草稿保存 / 提交进件 / 查询状态 / 获取签约 URL / 解除签约 / 删除草稿）；`admin-sub-merchants.ts`（`/api/admin/sub-merchants` 管理 5 端点：列表 / 详情 / 手动同步 / 强制状态 / 内部备注）。
- **前端页面**：`/my/sub-merchant`（用户进件向导页，4 步骤 + 状态展示 + `WECHAT_ECOMMERCE_ENABLED=false` 警示横幅）；`/admin/sub-merchants`（管理员列表 + 详情浮层 + 状态强更 + 备注）。
- **App.tsx**：新增 2 条 lazy import + 2 条 Route（`/my/sub-merchant` / 管理员 `/sub-merchants`）。
- **版本升至 V8.4-A**（4 处常量同步）。

### 本次修复
- 无（纯新增架构，不改现有逻辑）。

### 本次不动
- 直连微信 Native 支付（`wechat.ts` / `payment-orders.ts` / `markWechatOrderPaid`）
- 支付宝代码、密钥、回调路由
- 订单状态机 / 保证金 / 结算 / 任务发布 / 私聊
- 后台权限体系（`requireAdmin` / `requireFounder`）
- 首页视觉 / DB 已有任何表结构

### 开关与安全边界
- `WECHAT_ECOMMERCE_ENABLED`（默认 false）：控制所有 14 个适配器函数；未设 = false 安全失败
- `REQUIRE_WECHAT_SUB_MERCHANT`（默认 false）：控制 `requireSubMerchant` 守卫；未设 = false（即平台直连模式，不强制进件）
- 两开关完全独立，均不影响现有 direct Native 支付路径
- 未接任何真实微信电商收付通 API，无真实进件、无真实分账、无真实冻结资金

### 影响评估
- ❌ 不影响视觉规范（新页面遵循主蓝/交易橙规范）
- ❌ 不影响当前交易规则（守卫默认放行，不改现有支付链路）
- ⚠️ 管理员新增二级商户管理入口 `/admin/sub-merchants`（需要 admin/super_admin 角色）
