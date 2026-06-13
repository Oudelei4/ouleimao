-- V7.8-H1 services 表新增字段：不包含内容 / 是否商用 / 售后说明
-- 可重复执行（IF NOT EXISTS），不破坏已有数据

ALTER TABLE services ADD COLUMN IF NOT EXISTS not_included text;
ALTER TABLE services ADD COLUMN IF NOT EXISTS commercial_allowed boolean;
ALTER TABLE services ADD COLUMN IF NOT EXISTS after_sale_note text;
