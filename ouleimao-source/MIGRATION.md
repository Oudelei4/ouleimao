# 数据库迁移指南 (MIGRATION)

> AI接单广场 V7.2 · Drizzle ORM 迁移流程

## 1. 工具与位置

- ORM：`drizzle-orm` (postgres-js driver)
- Schema 源文件：`lib/db/src/schema/*.ts`
- 迁移目录：`lib/db/migrations/`
- 配置：`lib/db/drizzle.config.ts`

## 2. 开发期：直接 push（不写迁移）

仅适合个人开发分支与早期内测：

```bash
pnpm --filter @workspace/db run push
```

Drizzle 会对照 `DATABASE_URL` 当前结构与 `schema/*.ts`，**直接 ALTER**。
不可在线上生产环境使用 push，因为它不留迁移文件、无法审计。

## 3. 生产期：生成 + 提交 + 应用迁移

```bash
# 1) 修改 lib/db/src/schema/*.ts
# 2) 生成迁移 SQL
pnpm --filter @workspace/db exec drizzle-kit generate

# 3) 检查 lib/db/migrations/<timestamp>_xxx.sql 内容是否符合预期
#    （重命名列、加索引、更名表 等都需人工核查）

# 4) 提交到 git
git add lib/db/migrations/
git commit -m "chore(db): add migration ..."

# 5) 部署到生产 → 启动时自动应用 / 或手动：
pnpm --filter @workspace/db exec drizzle-kit migrate
```

## 4. 迁移前的安全清单

- [ ] 已对生产 DB 做最近 1 次完整 `pg_dump` 备份（见 BACKUP.md）
- [ ] 迁移涉及的列在线上没有海量旧数据需回填？如有需先编写回填脚本
- [ ] 是否会锁表？大表 `ALTER` 在 PG 14+ 大多 metadata-only，确认无 `SET DEFAULT` / `SET NOT NULL` 全表回扫
- [ ] 索引创建建议加 `CONCURRENTLY`（drizzle 默认不加，需手工编辑 SQL）

## 5. 常见迁移类型

### 加列（无默认值）
安全。push 即可。

### 加列（带默认值）
PG ≥ 11 已是 metadata-only，安全。

### 加 NOT NULL 约束（已有数据）
**两步走**：① 先回填数据 ② 再 `ALTER ... SET NOT NULL`。

### 删列
慎重。先在代码里停止使用 → 等一个发布周期 → 再删除 schema 字段并迁移。

### 改列类型 / 改名
建议「新列 + 双写 + 迁移读取 + 删旧列」四步法。

### 加唯一索引
先 `SELECT` 检查重复行；用 `CREATE UNIQUE INDEX CONCURRENTLY`。

## 6. V7.2 已应用的关键变更回顾

| 时机 | 变更 | 说明 |
| --- | --- | --- |
| V5.9 | `applications`/`order_intents`/`provider_applications.user_id` | 真实交易闭环 |
| V5.9.2 | `user_activity_logs` 新表 | 与 admin audit_logs 分离 |
| V5.9.2 | `uniq_active_order_intent_per_task` partial unique | 同任务唯一活跃意向 |
| V6.0 | `tasks.is_official_example` / `feedbacks` 新表 | 官方示例徽 + 用户反馈闭环 |
| V7.1 | `page_views` 表 + `notifications`/`uploads_media`/`circle_*` 互动表 | 数据中台与圈子互动 |
| V7.2 | `circle_comments`、`circle_likes`、`circle_favorites` | 真实评论/点赞/收藏，配合 `/circle/posts/mine` 与 `/my/content` |

## 7. 紧急回滚迁移

1. 找到故障迁移文件 `lib/db/migrations/<n>.sql`。
2. 手写反向 SQL（drizzle 默认不生成 down 脚本）。
3. 在 staging 验证后再上生产。
4. 回滚后**仍要做一次 `pg_dump`**，避免下一次部署冲突。

## 8. Schema 一致性检查

```bash
# 对比 schema 与实际 DB 是否漂移
pnpm --filter @workspace/db exec drizzle-kit check
```

发现漂移立即止血：要么补迁移文件，要么手工同步至 schema。
