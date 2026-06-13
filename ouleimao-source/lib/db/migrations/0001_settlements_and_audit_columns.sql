-- V7.8-G 正式 migration 文件
-- 可重复执行（全部使用 IF NOT EXISTS / DO $$ ... END $$）
-- 创建时间：2026-05-25
-- 描述：新增结算管理两张表 + audit_logs 三个新字段

-- 1. audit_logs 新增字段
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name='audit_logs' AND column_name='reason') THEN
    ALTER TABLE audit_logs ADD COLUMN reason text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name='audit_logs' AND column_name='before_snapshot') THEN
    ALTER TABLE audit_logs ADD COLUMN before_snapshot jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name='audit_logs' AND column_name='after_snapshot') THEN
    ALTER TABLE audit_logs ADD COLUMN after_snapshot jsonb;
  END IF;
END $$;

-- 2. seller_payout_accounts（服务方收款账户）
CREATE TABLE IF NOT EXISTS seller_payout_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  payout_type TEXT NOT NULL,          -- "alipay" | "wechat"
  account TEXT NOT NULL,
  real_name TEXT NOT NULL,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'unbound',  -- unbound | pending | verified | abnormal
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payout_accounts_user_id ON seller_payout_accounts(user_id);

-- 3. settlements（结算单）
CREATE TABLE IF NOT EXISTS settlements (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL,
  seller_id INTEGER NOT NULL,
  buyer_id INTEGER NOT NULL,
  gross_amount INTEGER NOT NULL,        -- 分
  platform_fee INTEGER NOT NULL DEFAULT 0, -- 分
  payout_amount INTEGER NOT NULL,       -- 分（gross - fee）
  payout_type TEXT,                     -- "alipay" | "wechat" | null
  payout_account_id INTEGER,
  status TEXT NOT NULL DEFAULT 'not_ready',
    -- not_ready | pending | processing | paid | failed | held | cancelled
  fail_reason TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT,
  paid_at TIMESTAMPTZ,
  scheduled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_settlements_order_id ON settlements(order_id);
CREATE INDEX IF NOT EXISTS idx_settlements_seller_id ON settlements(seller_id);
