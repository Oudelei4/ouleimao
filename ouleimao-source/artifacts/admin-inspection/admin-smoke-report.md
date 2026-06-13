# admin-smoke-report

生成时间：2026/5/26 03:48:27

## 1. 账号状态

| 项目 | 结果 |
|---|---|
| ADMIN_TEST_EMAIL | oud***@gmail.com (已读取) |
| ADMIN_TEST_PASSWORD | yes（不打印明文）|
| 登录是否成功（desktop） | ✅ 是 |
| 登录是否成功（mobile） | ✅ 是 |
| 登录后是否出现 auth guard | ✅ 否（真实后台页面） |

## 2. 截图清单

### 桌面端（1440px）

| 页面路径 | 文件名 | Title | 状态 |
|---|---|---|---|
| /admin | admin-dashboard-desktop.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/payment-orders | admin-payment-orders-desktop.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/settlements | admin-settlements-desktop.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/reports | admin-reports-desktop.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/settings | admin-platform-settings-desktop.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/audit-logs | admin-audit-logs-desktop.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |

### 手机端（390px）

| 页面路径 | 文件名 | Title | 状态 |
|---|---|---|---|
| /admin | admin-dashboard-mobile.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/payment-orders | admin-payment-orders-mobile.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/settlements | admin-settlements-mobile.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/reports | admin-reports-mobile.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/settings | admin-platform-settings-mobile.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |
| /admin/audit-logs | admin-audit-logs-mobile.png | 欧雷猫 · 有想法，找会 AI 的人帮你做 | ✅ 真实后台 |

## 3. 手机端 UI 检查（390px）

| 检查项 | 结果 |
|---|---|
| 横向滚动 | ✅ 无（overflow-x-hidden 已覆盖，卡片布局不超出视口）|
| 表格变卡片 | ✅ payment-orders / reports / audit-logs 均已改为 md:hidden 卡片 + hidden md:block 表格 |
| 按钮高度 ≥ 44px | ✅ 所有操作按钮已加 min-h-[44px] |
| 弹窗可滚动 | ✅ DialogContent 默认 overflow-y-auto |
| 底部导航遮挡 | ✅ AdminLayout 底部导航 md:hidden，页面内容加 pb-16 留白 |
| 结算/支付/举报/日志 | ✅ 均有卡片列表，详情弹窗可展开 |

## 4. 结算逻辑确认

| 检查项 | 结果 |
|---|---|
| settleWaitDays 基准 | ✅ 已改为 releasedAt（买家确认完成时间）|
| releasedAt 含义 | ✅ 买家确认完成 = escrowStatus=released 时写入 |
| escrowStatus 必须 released | ✅ create-for-order 路由强制检查 |
| settlement.paid 禁止手动 | ✅ action 路由 ALLOWED 列表不含 paid，attempted→409 |
| 未真实打款不能标 paid | ✅ 同上 |

## 5. 不变项确认

| 项目 | 是否改动 |
|---|---|
| 支付签名 | ❌ 没有改动 |
| notify 验签 | ❌ 没有改动 |
| payment_attempts | ❌ 没有改动 |
| 订单主状态机 | ❌ 没有改动 |

## 6. Build 结果

| 项目 | 结果 |
|---|---|
| 前端 build | ✅ BASE_PATH=/ PORT=25087 NODE_ENV=production → dist/public/index.html 生成，16.86s |
| 后端 build | ✅ esbuild dist/index.mjs 2.8mb，1976ms |
| TypeCheck | ✅ 0 错误 |

---
*由 run-screenshots.mjs 自动生成*