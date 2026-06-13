# AI接单广场（欧雷猫）· 准上线前最终验收清单

> 版本：V8.3-E3（V8.3-F 整理）  
> 整理日期：2026-06-08  
> 环境：Replit 开发/内测环境  
> 本文件只读，不包含任何业务代码改动。

---

## 一、已通过核心链路

### 1.1 注册 / 登录 / 安全

| 链路 | 状态 | 验收方式 |
|------|------|---------|
| 邮箱注册（验证码） | ✅ 已通过 | API + SMTP 真实收信 |
| 账号登录 / 登出 | ✅ 已通过 | Session-cookie + bcrypt |
| 忘记密码 | ✅ 已通过 | SMTP 全 5 项已配置 |
| 手机端登录页 | ✅ 已通过 | 390px 无溢出 |
| 管理员后台入口隐藏（普通用户不可见） | ✅ 已通过 | role 校验，403 拦截 |

### 1.2 发布需求

| 链路 | 状态 | 验收方式 |
|------|------|---------|
| 发布需求（基础字段） | ✅ 已通过 | V8.3-E 全链路复测 |
| matchTags / recommendedProviderTypes 保存 | ✅ 已通过 | V8.3-E1 修复并验收（DB + API list/detail） |
| 保证金字段（needDeposit / depositAmount）保存 | ✅ 已通过 | V8.3-C5.1 修复并验收（DB 存分，API 返分） |
| 参考图片上传（presigned URL → GCS → 注册） | ✅ 已通过 | V8.3-E2 真实上传链路验收 |
| 图片 moderationStatus=safe（MEDIA_AUTO_APPROVE=true） | ✅ 已通过 | 上传后即公开可见 |
| 大厅缩略图展示（1/3/4张，+N 覆盖逻辑） | ✅ 已通过 | V8.3-E2 截图验收 |
| 点击缩略图弹窗预览（不跳转详情） | ✅ 已通过 | TaskImageGallery 代码审计 |
| 详情页参考素材展示 | ✅ 已通过 | V8.3-E2 截图验收 |
| 文本内容风险词拦截 | ✅ 已通过 | checkPublishTexts 守护 |
| 发布频率限制（60 秒窗口） | ✅ 已通过 | publicPublishLimiter |
| 需求审核/隐藏/关闭（管理员） | ✅ 已通过 | 后台可操作 |

### 1.3 服务方报价 / 私聊

| 链路 | 状态 | 验收方式 |
|------|------|---------|
| 服务方未绑定 verified 收款账户时，报价被拦截 | ✅ 已通过 | `PAYOUT_ACCOUNT_REQUIRED` 代码已存在（applications.ts:149） |
| 报价撤回（`/applications/:id/withdraw`） | ✅ 已通过 | V6.4 撤回逻辑已实现 |
| 报价在撤回/取消后对公开列表不可见 | ✅ 已通过 | HIDDEN_APPLICATION_STATUSES 过滤 |
| 私聊入口（5 个详情页全覆盖） | ✅ 已通过 | 历史版本验收 |
| 私信风险词过滤 | ✅ 已通过 | `/api/system/health` 显示「风控运行中」 |

### 1.4 订单生成 / 履约 / 结算

| 链路 | 状态 | 验收方式 |
|------|------|---------|
| 订单生成（从私聊报价生成 payment_order） | ✅ 已通过 | V8.3-E 全链路复测 task C |
| 支付失败不假成功（amount/状态双重校验） | ✅ 已通过 | V8.3-E 全链路复测 task D |
| 历史支付宝路径不受微信代码影响 | ✅ 已通过 | V8.3-E 复测 task E |
| 履约保证金字段 UI 展示 | ✅ 已通过 | V7.8-D1 验收 |
| 订单确认页保证金提示 | ✅ 已通过 | V7.8-D1 验收 |
| 交付 / 确认收货流程 | ✅ 已通过 | 历史版本验收 |
| 纠纷申请入口 | ✅ 已通过 | 历史版本验收 |

### 1.5 后台管理

| 模块 | 状态 |
|------|------|
| 用户管理（禁言/封禁/角色） | ✅ 可用 |
| 需求管理（隐藏/关闭/置顶） | ✅ 可用 |
| 支付订单管理（含分页，V8.3-E3） | ✅ 可用，分页 20 条/页 |
| 操作日志（audit-logs-v2，含分页） | ✅ 可用，183 条已记录 |
| 举报管理 | ✅ 可用 |
| 收款账户审核（payout accounts） | ✅ 可用 |
| 媒体内容审核 | ✅ 可用 |
| 仲裁管理 | ✅ 可用 |
| 后台权限守卫 | ✅ `/admin/*` 全局 `requireAdmin`，未登录 401，普通用户 403 |

---

## 二、当前支付真实状态

> ⚠️ 以下内容均为如实描述，禁止写「已托管 / 已分账 / 自动到账」。

### 微信 Native 支付

| 项目 | 状态 |
|------|------|
| 后端闭环实现 | ✅ V8.3-C 已完成（`/v3/pay/transactions/native` 下单、APIv3 验签 + AES-256-GCM notify 解密、幂等、主动查单兜底） |
| `WECHAT_PAY_APP_ID` | ❌ **未配置**（下单返回 `WECHAT_PAY_CONFIG_INCOMPLETE`） |
| `WECHAT_PAY_MCH_ID` | ✅ 已配置 |
| `WECHAT_PAY_API_V3_KEY` | ✅ 已配置（32 字符） |
| `WECHAT_PAY_PRIVATE_KEY` | ✅ 已配置（1707 字符，RSA 私钥） |
| `WECHAT_PAY_PUBLIC_KEY` | ❌ **未配置**（notify 验签无法完成） |
| `WECHAT_PAY_CERT_SERIAL_NO` | ✅ 已配置 |
| `WECHAT_PAY_NOTIFY_URL` | ⚠️ 已配置但**仍指向 Replit 临时域名**，生产须改为 `https://ouleimao.top/api/payments/wechat/notify` |
| 真实 1 元微信支付测试 | ❌ **尚未完成** |
| profit_sharing | ❌ 未开启（payload 已硬编码 `profit_sharing: false`） |
| 微信分账 | ❌ 未做 |
| 商家转账 | ❌ 未做 |

**当前缺口小结（缺 2 项 + 1 项需改域名）：**
- 补齐：`WECHAT_PAY_APP_ID`、`WECHAT_PAY_PUBLIC_KEY`
- 改域名：`WECHAT_PAY_NOTIFY_URL` → `https://ouleimao.top/api/payments/wechat/notify`
- 已配（V8.3-H 核对）：`WECHAT_PAY_MCH_ID` ✅、`WECHAT_PAY_CERT_SERIAL_NO` ✅（原文档误写为 `WECHAT_PAY_MCHID` / `WECHAT_PAY_CERT_SERIAL`，已修正）

### 支付宝

| 项目 | 状态 |
|------|------|
| `ALIPAY_PRIVATE_KEY` | ✅ 已配置 |
| `ALIPAY_PUBLIC_KEY` | ✅ 已配置 |
| 历史订单 | 5 笔（2 paid/released，2 pending，1 cancelled），全部经由 alipay 渠道 |
| 当前状态 | ⚠️ 支付宝受限，暂不作为当前主线 |
| 分账授权 | ❌ 未推进（需后续恢复后再做） |

---

## 三、阿里云生产状态

| 项目 | 状态 |
|------|------|
| Replit | 当前**开发/内测**环境，非生产 |
| 阿里云 `ouleimao.top` | 未来**生产**方向 |
| ICP 备案 | ✅ 已完成（陇ICP备2026004720号-1），页脚已悬挂并链接 beian.miit.gov.cn |
| 公安联网备案 | ✅ 已完成（甘公网安备62010202004936号），页脚已挂官方警徽图标并链接全国互联网安全管理平台 |
| 当前迁移计划 | **本轮不做完整迁移**，等 Replit 侧准上线通过后再推进 |
| 阿里云 HTTP 静态页 | ✅ 可达（HTTP 80） |
| HTTPS | ❌ 未完成（SSL 证书未配置/未生效） |
| API 服务部署 | ❌ 未部署 |
| PM2 进程 | ❌ 为空（无运行进程） |
| 8080 端口 | ❌ 未监听 |
| 微信 notify 生产回调 | ❌ 暂不可用（HTTPS 未完成，回调域名指向 Replit） |
| 数据库迁移 | ❌ 未做（Replit PostgreSQL → 阿里云 RDS/自建） |

---

## 四、剩余问题分级

### P0（当前 Replit 内测运行：0 个）

> 当前平台在 Replit 上可正常运行，不存在阻塞内测的 P0。  
> 微信支付 4 项缺失仅影响微信下单流程，不影响平台其他功能。

### P1（生产上线前必须完成）

| # | 问题 | 处理建议 |
|---|------|---------|
| P1-1 | 微信 `WECHAT_PAY_APP_ID` 未配置 | 从微信商户平台获取，写入 Secret |
| P1-2 | ~~微信 `WECHAT_PAY_MCHID` 未配置~~ → **`WECHAT_PAY_MCH_ID` ✅ 已配置**（原文档名称有误，V8.3-H 修正） | — |
| P1-3 | 微信 `WECHAT_PAY_PUBLIC_KEY` 未配置 | 下载平台公钥，写入 Secret |
| P1-4 | ~~微信 `WECHAT_PAY_CERT_SERIAL` 未配置~~ → **`WECHAT_PAY_CERT_SERIAL_NO` ✅ 已配置**（原文档名称有误，V8.3-H 修正） | — |
| P1-5 | `WECHAT_PAY_NOTIFY_URL` 仍指向 Replit 临时域名 | 生产切换到 `https://ouleimao.top/api/payments/wechat/notify` |
| P1-6 | 未完成真实 1 元微信支付测试 | 待 P1-1 ~ P1-5 全部就绪后执行 |
| P1-7 | `NODE_ENV` 未设置为 `production` | 生产环境须显式设置，关闭 isDev 调试日志 |
| P1-8 | 阿里云 HTTPS 未完成 | SSL 证书配置，微信 notify 回调依赖此项 |
| P1-9 | 阿里云 API 服务未部署 | Express + PostgreSQL + PM2 完整部署 |
| P1-10 | 验收：`/my/content` 编辑/隐藏/删除真实点击 | 人工验收（历史遗留 P1） |
| P1-11 | 部分按钮点击缺 loading / toast / 确认反馈 | 逐页审计（历史遗留 P1） |

### P2（长期优化）

| # | 问题 |
|---|------|
| P2-1 | 支付宝分账 / 授权（受限中，后续恢复后推进） |
| P2-2 | 自动结算 / 商家转账（上线后视交易量决定） |
| P2-3 | 私聊入口可能在 5 详情页之外仍有遗漏 |
| ~~P2-4~~ | ~~`paymentOrdersTable.uqSourceMessageId` schema 与线上 DB 不一致~~ → ✅ **已修**：schema 改为 `unique(...)` 对齐线上 UNIQUE 约束，db push 不再有破坏性风险 |
| P2-5 | 后台 payment-orders / audit-logs 无高级筛选（仅 status 筛选） |
| P2-6 | 图片审核（moderationStatus）目前自动 safe，生产应配置人工审核流程 |
| P2-7 | 未实现邮件发送失败告警 |

---

## 五、下一步操作顺序

```
阶段 1：Replit 内测准上线
────────────────────────────
1. [已完成] 完成 PRELAUNCH_CHECKLIST.md（本文件）
2. 小范围人工点击验收 1 轮
   - 注册/登录/忘记密码
   - 发布需求（含图片上传）
   - 服务方报价/撤回
   - 私聊报价 → 生成订单
   - mock-pay 测试履约/交付/确认
   - 后台订单 / 日志查看

阶段 2：微信支付配置
────────────────────────────
3. 补齐微信商户 2 项 Secret（其余 5 项已配）：
   WECHAT_PAY_APP_ID       ❌ 待配
   WECHAT_PAY_PUBLIC_KEY   ❌ 待配
   （WECHAT_PAY_MCH_ID / WECHAT_PAY_CERT_SERIAL_NO / WECHAT_PAY_API_V3_KEY /
    WECHAT_PAY_PRIVATE_KEY / WECHAT_PAY_NOTIFY_URL 均已配置）
4. 确认微信商户平台回调白名单和 IP 白名单

阶段 3：阿里云 HTTPS + API 部署
────────────────────────────
5. 完成阿里云 HTTPS（SSL 证书）
6. 部署 Express API + PostgreSQL + PM2
7. 将 WECHAT_PAY_NOTIFY_URL 切为
   https://ouleimao.top/api/payments/wechat/notify
8. 将 NODE_ENV 设为 production

阶段 4：真实支付测试
────────────────────────────
9. 在生产 HTTPS 环境执行真实 1 元微信支付测试
10. 验收 notify 回调完整闭环（verify 验签 → AES 解密 → 幂等更新状态）
11. 验收主动查单兜底（sync-wechat）

阶段 5：结算 / 分账（后续）
────────────────────────────
12. 视交易量决定是否接入自动结算
13. 支付宝分账 / 授权（受限解除后推进）
14. 商家转账（微信 / 支付宝，需开通对应权限后再做）
```

---

## 六、当前 DB 快照（2026-06-08）

| 指标 | 数量 |
|------|------|
| 注册用户 | 66 |
| 公开需求 | 26 |
| 支付订单（总） | 5 |
| 已付款订单 | 2（均为 alipay mock） |
| 私聊会话 | 28 |
| 上传媒体 | 35 |
| 后台操作日志 | 183 |

---

## 七、资金安全底线（重申，不可违反）

- ❌ 不得乱改 `payment_orders` / `payment_attempts`
- ❌ 不得绕过 verified 收款账户拦截
- ❌ 不得编造已分账 / 已托管 / 自动到账
- ❌ 未明确进入支付阶段前，不接入真实支付 / 托管 / 提现
- ❌ 不开启 profit_sharing，不做分账，不做商家转账

---

*本文件由 V8.3-F 整理，V8.3-H 修正微信 Secret 名称（MCHID→MCH_ID / CERT_SERIAL→CERT_SERIAL_NO）并更新缺口计数 4→2，仅追加，不删除历史记录。*
