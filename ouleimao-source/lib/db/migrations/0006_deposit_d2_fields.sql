-- V8.1-D2: provider_deposits 新增关联字段 + order_intents 新增保证金状态字段
-- 幂等：所有字段使用 ADD COLUMN IF NOT EXISTS

-- provider_deposits 新增字段
ALTER TABLE provider_deposits
  ADD COLUMN IF NOT EXISTS application_id integer REFERENCES applications(id),
  ADD COLUMN IF NOT EXISTS order_intent_id integer REFERENCES order_intents(id),
  ADD COLUMN IF NOT EXISTS payment_order_id integer REFERENCES payment_orders(id),
  ADD COLUMN IF NOT EXISTS pay_deadline_at timestamptz,
  ADD COLUMN IF NOT EXISTS expired_at timestamptz,
  ADD COLUMN IF NOT EXISTS expire_reason text;

-- order_intents 新增字段
ALTER TABLE order_intents
  ADD COLUMN IF NOT EXISTS provider_deposit_id integer REFERENCES provider_deposits(id),
  ADD COLUMN IF NOT EXISTS provider_deposit_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS provider_deposit_deadline_at timestamptz,
  ADD COLUMN IF NOT EXISTS buyer_payment_deadline_at timestamptz;
