-- V7.8-J2.3: 取消申诉字段（另一方拒绝取消 → 进入平台仲裁）
-- 幂等，可重复执行
ALTER TABLE order_intents ADD COLUMN IF NOT EXISTS cancel_rejected_by INTEGER;
ALTER TABLE order_intents ADD COLUMN IF NOT EXISTS cancel_reject_reason TEXT;
ALTER TABLE order_intents ADD COLUMN IF NOT EXISTS cancel_disputed_at TIMESTAMPTZ;
