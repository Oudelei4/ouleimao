-- V8.2-A1: 报价状态跟踪字段
ALTER TABLE messages ADD COLUMN IF NOT EXISTS quote_status varchar(20) DEFAULT 'pending';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS quote_expires_at timestamptz;
