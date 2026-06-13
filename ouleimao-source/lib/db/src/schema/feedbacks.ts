import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const feedbacksTable = pgTable("feedbacks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  type: text("type").notNull(),
  content: text("content").notNull(),
  contact: text("contact"),
  relatedPage: text("related_page"),
  attachmentUrl: text("attachment_url"),
  status: text("status").notNull().default("待处理"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Feedback = typeof feedbacksTable.$inferSelect;
