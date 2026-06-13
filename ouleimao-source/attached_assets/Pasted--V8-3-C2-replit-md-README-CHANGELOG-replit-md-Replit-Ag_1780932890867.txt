本轮版本：V8.3-C2「项目上下文瘦身：replit.md / README / CHANGELOG 整理」

目标：
replit.md 太长，影响 Replit Agent 后续理解和执行。
本轮只做文档结构整理，不改业务代码、不改支付、不改数据库、不改 UI。

开发前 6 点声明：

1. 新增：

* 将历史版本摘要归档到 docs/CHANGELOG.md
* 精简 replit.md，只保留当前状态、核心规则、最近关键版本
* 如 README 存在，则只保留项目当前状态和开发入口说明

2. 修复：

* replit.md 过长导致 Agent 上下文混乱的问题

3. 不动：

* 微信支付 V8.3-C
* 微信生产清单 docs/WECHAT_PRODUCTION_CHECKLIST.md
* 支付宝
* payment_attempts
* payment_orders
* notify
* settlements
* 订单状态机
* 后台权限
* 前端页面
* 数据库

4. 视觉：

* 不影响

5. 交易规则：

* 不影响

6. 后台权限：

* 不影响

一、整理原则

1. replit.md 只保留：

* 当前版本：V8.3-C / V8.3-C1 / V8.3-C2
* 当前项目定位
* 当前最高优先级
* 绝对不能动的资金安全规则
* 支付当前真实状态
* 生产上线前置条件
* 最近 3 个版本的关键摘要
* 给 Replit Agent 的开发约束

2. 历史版本摘要移入：
   docs/CHANGELOG.md

3. README 如存在：
   只保留项目说明、当前状态、开发入口、关键文档链接。
   不要堆历史版本流水账。

二、replit.md 必须保留的核心内容

必须保留这些核心规则：

1. 欧雷猫定位：
   AI 需求整理 + 服务方能力匹配 + 交易协作平台。

2. 当前上线冲刺优先级：
   注册/登录 → 发布需求 → 报价/私聊 → 选方案 → 支付 → 交付 → 确认 → 结算 → 纠纷处理。

3. 资金安全底线：

* 不得乱改 payment_orders
* 不得乱改 payment_attempts
* 不得绕过 verified 收款账户拦截
* 不得编造已分账
* 不得编造资金托管
* 不得编造自动到账

4. 当前微信支付状态：

* V8.3-C 已实现微信 Native 后端闭环
* 当前缺 WECHAT_PAY_APP_ID / WECHAT_PAY_PUBLIC_KEY
* WECHAT_PAY_NOTIFY_URL 生产值应为 https://ouleimao.top/api/payments/wechat/notify
* 当前未开启 profit_sharing
* 当前未做分账
* 当前未做商家转账
* 当前尚未完成真实 1 元支付测试

5. 当前支付宝状态：

* 支付宝受限，暂不作为今晚主线
* 支付宝分账/授权仍需后续恢复后推进

6. 当前部署状态：

* Replit 为开发环境
* 阿里云 / ouleimao.top 为生产方向
* 微信真实测试必须等生产 HTTPS 与回调地址稳定

7. 当前视觉规则：

* 白色/浅灰平台风
* 主操作橙色
* 不做黑金科技风
* 不再做一元体验区
* 资源库保留

8. 当前不做：

* 新手成长值
* 一元体验区
* 积分/代币
* 钱包
* 假托管
* 假分账
* 页面继续乱扩

三、docs/CHANGELOG.md 归档要求

将 V7.x、V8.0、V8.1、V8.2、V8.3 之前的历史版本摘要按时间顺序移入 docs/CHANGELOG.md。

要求：

1. 不丢失历史记录。
2. 每个版本保留：

* 版本号
* 日期如有
* 核心变更
* 验收结论
* 遗留问题

3. 不要把敏感密钥、密码、商户号明文写入文档。
4. 不要把已废弃的一元体验区作为当前方向，只能放在历史归档里说明已废弃。

四、README 要求

如果 README.md 存在：
只保留：

* 项目简介
* 当前版本
* 当前运行/开发说明
* 关键文档链接：

  * docs/CHANGELOG.md
  * docs/WECHAT_PRODUCTION_CHECKLIST.md
  * docs/WECHAT_MODE_A_AUDIT.md
  * docs/ALIPAY_PRODUCTION_CHECKLIST.md 如存在
* 当前支付状态摘要

不要把 README 写成长篇历史流水账。

五、验收

完成后必须输出：

1. 修改文件列表
2. replit.md 当前剩余大纲
3. docs/CHANGELOG.md 是否包含历史版本摘要
4. README.md 是否整理
5. 是否保留微信 V8.3-C / C1 关键状态
6. 是否保留资金安全底线
7. 是否未改任何业务代码
8. 是否未改支付代码
9. 是否未改数据库
10. 是否未输出密钥明文
11. typecheck 是否无需运行；如果没有业务代码改动，可说明无需运行

六、禁止事项

本轮不要：

* 改支付代码
* 改微信代码
* 改支付宝代码
* 改订单状态机
* 改前端页面
* 改数据库
* 新增功能
* 删除 docs/WECHAT_PRODUCTION_CHECKLIST.md
* 删除 docs/WECHAT_MODE_A_AUDIT.md
* 删除重要历史记录
