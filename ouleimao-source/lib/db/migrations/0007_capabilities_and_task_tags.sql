-- V8.2-A: provider_capabilities + tasks match fields
-- Idempotent

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS match_tags     jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS recommended_provider_types jsonb NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS provider_capabilities (
  id               serial PRIMARY KEY,
  user_id          integer NOT NULL UNIQUE,
  capability_types jsonb   NOT NULL DEFAULT '[]',
  intro            text,
  price_hint       text,
  delivery_time    text,
  case_url         text,
  receive_matches  boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
