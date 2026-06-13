-- V7.8-K: 履约倒计时、自动确认、纠纷闭环
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS delivery_deadline_at TIMESTAMPTZ;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS confirm_deadline_at TIMESTAMPTZ;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS auto_confirmed_at TIMESTAMPTZ;
