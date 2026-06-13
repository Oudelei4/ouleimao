import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const resourcesTable = pgTable("resources", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  title: text("title").notNull(),
  resourceType: text("resource_type").notNull(),
  summary: text("summary").notNull(),
  content: text("content").notNull().default(""),
  suitableFor: text("suitable_for").notNull().default(""),
  tags: text("tags").array().notNull().default([]),
  resourceLinks: text("resource_links").array().notNull().default([]),
  mediaIds: integer("media_ids").array().notNull().default([]),
  isFree: boolean("is_free").notNull().default(true),
  isOneYuan: boolean("is_one_yuan").notNull().default(false),
  allowDm: boolean("allow_dm").notNull().default(true),
  status: text("status").notNull().default("pending"),
  isOfficialExample: boolean("is_official_example").notNull().default(false),
  isHomeRecommended: boolean("is_home_recommended").notNull().default(false),
  isHidden: boolean("is_hidden").notNull().default(false),
  isDeleted: boolean("is_deleted").notNull().default(false),
  // V7.8-D1: 1元体验区价格强制（isOneYuan=true 时后端强制为 1）
  priceInYuan: integer("price_in_yuan"),
  auditNote: text("audit_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Resource = typeof resourcesTable.$inferSelect;
