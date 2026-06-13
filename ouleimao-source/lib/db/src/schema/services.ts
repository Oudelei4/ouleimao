import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const servicesTable = pgTable("services", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  summary: text("summary").notNull(),
  priceMin: integer("price_min"),
  priceMax: integer("price_max"),
  // V7.4-A2: 创作者自选报价方式（平台不替定价）
  quoteMode: text("quote_mode").notNull().default("negotiable"), // negotiable | starting | fixed | staged
  startingPrice: integer("starting_price"),
  fixedPrice: integer("fixed_price"),
  quoteNote: text("quote_note"),
  period: text("period").notNull().default(""),
  deliverables: text("deliverables").notNull().default(""),
  needBuyerProvide: text("need_buyer_provide").notNull().default(""),
  revisionCount: integer("revision_count").notNull().default(2),
  notIncluded: text("not_included"),
  commercialAllowed: boolean("commercial_allowed"),
  afterSaleNote: text("after_sale_note"),
  supportPhased: boolean("support_phased").notNull().default(false),
  skills: text("skills").array().notNull().default([]),
  workLinks: text("work_links").array().notNull().default([]),
  mediaIds: integer("media_ids").array().notNull().default([]),
  publishTpl: text("publish_tpl"),
  status: text("status").notNull().default("pending"),
  isOfficialExample: boolean("is_official_example").notNull().default(false),
  isHomeRecommended: boolean("is_home_recommended").notNull().default(false),
  isHidden: boolean("is_hidden").notNull().default(false),
  isDeleted: boolean("is_deleted").notNull().default(false),
  auditNote: text("audit_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Service = typeof servicesTable.$inferSelect;
