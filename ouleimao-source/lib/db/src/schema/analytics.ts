import { pgTable, serial, text, integer, timestamp, index } from "drizzle-orm/pg-core";

export const pageViewsTable = pgTable("page_views", {
  id: serial("id").primaryKey(),
  visitorId: text("visitor_id").notNull(),
  userId: integer("user_id"),
  path: text("path").notNull(),
  referrer: text("referrer"),
  userAgent: text("user_agent"),
  deviceType: text("device_type"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  pathIdx: index("page_views_path_idx").on(t.path),
  createdIdx: index("page_views_created_idx").on(t.createdAt),
  visitorIdx: index("page_views_visitor_idx").on(t.visitorId),
}));

export type PageView = typeof pageViewsTable.$inferSelect;
