import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const worksShowcaseTable = pgTable("works_showcase", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  workType: text("work_type").notNull(),
  aiTools: text("ai_tools"),
  description: text("description").notNull(),
  workUrl: text("work_url"),
  mediaIds: integer("media_ids").array().notNull().default([]),
  isOriginal: boolean("is_original").notNull().default(true),
  hasAuthorization: boolean("has_authorization").notNull().default(false),
  visibility: text("visibility").notNull().default("public"),
  isHidden: boolean("is_hidden").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type WorksShowcase = typeof worksShowcaseTable.$inferSelect;
