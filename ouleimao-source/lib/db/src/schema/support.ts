import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const supportTicketsTable = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  contact: text("contact"),
  mediaIds: integer("media_ids").array().notNull().default([] as any),
  relatedType: text("related_type"),
  relatedId: integer("related_id"),
  pageUrl: text("page_url"),
  status: text("status").notNull().default("pending"),
  adminReply: text("admin_reply"),
  adminNote: text("admin_note"),
  handledBy: integer("handled_by"),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SupportTicket = typeof supportTicketsTable.$inferSelect;
