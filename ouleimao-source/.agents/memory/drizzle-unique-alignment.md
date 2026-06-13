---
name: drizzle unique vs uniqueIndex must match live DB
description: 改 drizzle 唯一约束前先查线上 DB 实际是 constraint 还是 index
---

# 规则

drizzle 的 `unique("name")` 生成 UNIQUE **约束**（pg_constraint contype='u'，附带同名索引）；
`uniqueIndex("name")` 只生成 UNIQUE **索引**（pg_indexes，无约束行）。
两者查询行为相同，但 drizzle-kit diff 把它们当不同对象 —— 类型不匹配时 `db push` 会 drop 一个再建另一个（破坏性）。

**Why:** payment_orders 的 `uq_payment_orders_source_message_id` 线上被手动建成 UNIQUE 约束，
而 schema 写的是 `uniqueIndex`，下次 push 会想拆约束改建索引。已改 schema 为 `unique()` 对齐。

**How to apply:** 改任何唯一约束/索引前，先查线上真实类型：
- 约束：`SELECT conname,contype FROM pg_constraint WHERE conrelid='表名'::regclass;`（contype 'u' = unique 约束）
- 索引：`SELECT indexname,indexdef FROM pg_indexes WHERE tablename='表名';`
schema 用哪个函数取决于线上是哪种。本仓禁止随意跑 `db push`（资金表），改 schema 仅为对齐防御。
