-- V8.0-B: seller_payout_accounts OAuth 字段扩展（幂等可重跑）
ALTER TABLE seller_payout_accounts
  ADD COLUMN IF NOT EXISTS oauth_provider      TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS provider_user_id    TEXT,
  ADD COLUMN IF NOT EXISTS provider_open_id    TEXT,
  ADD COLUMN IF NOT EXISTS provider_union_id   TEXT,
  ADD COLUMN IF NOT EXISTS access_token_enc    TEXT,
  ADD COLUMN IF NOT EXISTS refresh_token_enc   TEXT,
  ADD COLUMN IF NOT EXISTS token_expires_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS refresh_expires_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS oauth_authed_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reauth_required     BOOLEAN NOT NULL DEFAULT FALSE;

-- 防止同一 provider_user_id 绑定多个欧雷猫账号（仅对 verified + 非 manual 的行生效）
CREATE UNIQUE INDEX IF NOT EXISTS uq_payout_provider_user_id
  ON seller_payout_accounts (provider_user_id)
  WHERE provider_user_id IS NOT NULL AND status = 'verified';
