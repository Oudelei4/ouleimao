-- V8.2-B1: 个人资料扩展字段（幂等）
ALTER TABLE users ADD COLUMN IF NOT EXISTS user_role_intent TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS location       TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender         TEXT NOT NULL DEFAULT 'undisclosed';
