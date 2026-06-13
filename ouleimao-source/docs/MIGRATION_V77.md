# V7.6–V7.7 增量迁移 SQL

> 版本：V7.8-A
> 全部 SQL 均使用 `IF NOT EXISTS` / `IF NOT EXISTS COLUMN` 写法，幂等，可安全重跑。
> 在 Replit 开发库已通过 `drizzle-kit push` 自动创建；迁移到阿里云时需手动执行本文件。

---

## 执行方式

```bash
psql "$DATABASE_URL" -f docs/MIGRATION_V77.md --single-transaction
```

或逐节复制到 psql 交互模式执行。

---

## 一、users 表 — 邮箱验证字段（V7.6-C2-B）

```sql
-- 邮箱验证标志
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- 邮箱字段本身在早期版本可能已存在，确保列存在
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email TEXT;

-- 邮箱全局唯一（区分大小写，仅对非 NULL 值约束）
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_notnull
  ON users(lower(email))
  WHERE email IS NOT NULL;
```

---

## 二、email_verification_codes 表（V7.6-C2-B）

```sql
CREATE TABLE IF NOT EXISTS email_verification_codes (
  id         SERIAL PRIMARY KEY,
  email      TEXT NOT NULL,
  code       TEXT NOT NULL,
  type       TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  attempts   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_codes_email_type
  ON email_verification_codes(email, type);
```

---

## 三、order_intents 表 — 取消协商字段（V7.6-C2-A）

```sql
ALTER TABLE order_intents
  ADD COLUMN IF NOT EXISTS cancel_requested_by  INTEGER,
  ADD COLUMN IF NOT EXISTS cancel_reason        TEXT,
  ADD COLUMN IF NOT EXISTS cancel_requested_at  TIMESTAMPTZ;
```

---

## 四、payment_orders 表（V7.5-A / V7.7-B 增量字段）

```sql
-- V7.5-A: 基础支付订单表（若从更早版本迁移）
CREATE TABLE IF NOT EXISTS payment_orders (
  id                     SERIAL PRIMARY KEY,
  order_intent_id        INTEGER,
  conversation_id        INTEGER,
  source_message_id      INTEGER,
  source_type            TEXT NOT NULL DEFAULT 'quote',
  buyer_id               INTEGER NOT NULL,
  provider_id            INTEGER NOT NULL,
  task_id                INTEGER,
  title                  TEXT NOT NULL,
  amount_cents           INTEGER NOT NULL,
  platform_fee_cents     INTEGER NOT NULL DEFAULT 0,
  provider_amount_cents  INTEGER NOT NULL DEFAULT 0,
  currency               TEXT NOT NULL DEFAULT 'CNY',
  payment_status         TEXT NOT NULL DEFAULT 'unpaid',
  escrow_status          TEXT NOT NULL DEFAULT 'not_started',
  settlement_status      TEXT NOT NULL DEFAULT 'not_started',
  refund_status          TEXT NOT NULL DEFAULT 'none',
  payment_channel        TEXT NOT NULL DEFAULT 'none',
  is_mock_payment        BOOLEAN NOT NULL DEFAULT FALSE,
  trade_no               TEXT,
  out_trade_no           TEXT,
  provider_trade_no      TEXT,
  deliverables           TEXT NOT NULL DEFAULT '',
  deadline_note          TEXT NOT NULL DEFAULT '',
  revisions_note         TEXT NOT NULL DEFAULT '',
  payload_snapshot       JSONB,
  refund_reason          TEXT,
  refund_detail          TEXT,
  refund_evidence_media_ids INTEGER[] NOT NULL DEFAULT '{}',
  admin_note             TEXT,
  paid_at                TIMESTAMPTZ,
  confirmed_at           TIMESTAMPTZ,
  released_at            TIMESTAMPTZ,
  refunded_at            TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 源消息唯一索引（幂等）
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_orders_source_message_id
  ON payment_orders(source_message_id)
  WHERE source_message_id IS NOT NULL;
```

---

## 五、payment_attempts 表（V7.7-B5）

```sql
-- 每次向第三方下单都写入一行，outTradeNo 唯一
CREATE TABLE IF NOT EXISTS payment_attempts (
  id                    SERIAL PRIMARY KEY,
  payment_order_id      INTEGER NOT NULL,
  channel               TEXT NOT NULL DEFAULT 'alipay',
  out_trade_no          TEXT NOT NULL,
  amount_cents          INTEGER NOT NULL,
  status                TEXT NOT NULL DEFAULT 'created',
  -- created=已下单未跳转 / pending=已跳转 / paid=已付款 / closed=支付宝侧关单 / failed
  pay_url               TEXT,
  third_party_trade_no  TEXT,
  raw_notify            JSONB,
  raw_query             JSONB,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at               TIMESTAMPTZ,
  closed_at             TIMESTAMPTZ,
  last_queried_at       TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_attempts_out_trade_no
  ON payment_attempts(out_trade_no);

CREATE INDEX IF NOT EXISTS idx_payment_attempts_order_id
  ON payment_attempts(payment_order_id);
```

---

## 六、uploads_media 表 — 审核字段（V7.6-B6）

```sql
ALTER TABLE uploads_media
  ADD COLUMN IF NOT EXISTS source_page        VARCHAR(64),
  ADD COLUMN IF NOT EXISTS moderation_status  VARCHAR(16) NOT NULL DEFAULT 'safe',
  ADD COLUMN IF NOT EXISTS moderation_reason  TEXT,
  ADD COLUMN IF NOT EXISTS moderated_at       TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS moderated_by       INTEGER;
```

---

## 七、circle_comments 表 — 楼中楼字段（V7.6）

```sql
ALTER TABLE circle_comments
  ADD COLUMN IF NOT EXISTS parent_id          INTEGER,
  ADD COLUMN IF NOT EXISTS reply_to_user_id   INTEGER;

CREATE INDEX IF NOT EXISTS idx_circle_comment_post
  ON circle_comments(post_id, created_at);

CREATE INDEX IF NOT EXISTS idx_circle_comment_user
  ON circle_comments(user_id);
```

---

## 八、clarification_replies 表（V7.6）

```sql
CREATE TABLE IF NOT EXISTS clarification_replies (
  id                  SERIAL PRIMARY KEY,
  clarification_id    INTEGER NOT NULL,
  task_id             INTEGER NOT NULL,
  user_id             INTEGER NOT NULL,
  content             TEXT NOT NULL,
  reply_to_user_id    INTEGER,
  is_deleted          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 九、circle_likes / circle_favorites 表（V7.6）

```sql
CREATE TABLE IF NOT EXISTS circle_likes (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL,
  user_id    INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_circle_like
  ON circle_likes(post_id, user_id);
CREATE INDEX IF NOT EXISTS idx_circle_like_user
  ON circle_likes(user_id);

CREATE TABLE IF NOT EXISTS circle_favorites (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL,
  user_id    INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_circle_favorite
  ON circle_favorites(post_id, user_id);
CREATE INDEX IF NOT EXISTS idx_circle_favorite_user
  ON circle_favorites(user_id);
```

---

## 十、user_activity_logs 表（V7.6-C2-A）

```sql
CREATE TABLE IF NOT EXISTS user_activity_logs (
  id                       SERIAL PRIMARY KEY,
  actor_user_id            INTEGER NOT NULL,
  actor_role               TEXT NOT NULL DEFAULT 'user',
  action                   TEXT NOT NULL,
  target_type              TEXT NOT NULL,
  target_id                INTEGER,
  related_task_id          INTEGER,
  related_application_id   INTEGER,
  related_order_intent_id  INTEGER,
  note                     TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 十一、categories 表 — 软禁用字段（V7.8-A1）

```sql
-- 新增分类软禁用标志；DEFAULT FALSE 保证存量分类全部可见，幂等可重跑
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;
```

**验证 SQL：**

```sql
-- 确认字段已创建
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'categories'
  AND column_name = 'is_hidden';

-- 查看当前分类及禁用状态
SELECT id, name, slug, is_hidden FROM categories ORDER BY sort_order, id;
```

> **注意**：前台各页面（publish.tsx / tasks/index.tsx / tasks/edit.tsx）目前使用本地静态分类常量，
> 与 DB `categories` 表体系独立（命名不同）。禁用效果通过 `GET /api/categories`（过滤 isHidden=false）对外暴露，
> 如需前台完全受后台控制，后续需迁移前台常量改为调用此接口（V7.8-B 待规划）。

---

## 十二、执行后验证

```sql
-- 检查各表是否存在
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'users', 'email_verification_codes', 'order_intents',
    'payment_orders', 'payment_attempts', 'uploads_media',
    'circle_comments', 'clarification_replies',
    'circle_likes', 'circle_favorites', 'user_activity_logs'
  )
ORDER BY table_name;

-- 检查 payment_attempts 唯一索引
SELECT indexname FROM pg_indexes
WHERE tablename = 'payment_attempts';

-- 检查 users.email_verified 列
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'users'
  AND column_name IN ('email', 'email_verified');
```

---

## 十三、V7.8-D1 新增字段与表

### 13.1 platform_settings 持久化（system_config 表）

```sql
-- 平台配置 KV 表，替代内存存储
CREATE TABLE IF NOT EXISTS system_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by INTEGER,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 13.2 tasks 履约保障字段

```sql
-- 订单级履约保障要求：none / suggested / required
ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS guarantee_requirement TEXT NOT NULL DEFAULT 'none';
```

### 13.3 resources 1元体验区价格强制字段

```sql
-- 1元体验区强制价格，isOneYuan=true 时后端强制写为 1
ALTER TABLE resources
  ADD COLUMN IF NOT EXISTS price_in_yuan INTEGER;

-- 存量 isOneYuan=true 的数据补填 price_in_yuan=1
UPDATE resources SET price_in_yuan = 1 WHERE is_one_yuan = TRUE AND price_in_yuan IS NULL;
```

**验证 SQL：**

```sql
-- 确认 system_config 表存在
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'system_config';

-- 确认 tasks.guarantee_requirement 列存在
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'tasks' AND column_name = 'guarantee_requirement';

-- 确认 resources.price_in_yuan 列存在
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'resources' AND column_name = 'price_in_yuan';
```
