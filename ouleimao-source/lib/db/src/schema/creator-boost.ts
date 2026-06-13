import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const creatorBoostSubmissionsTable = pgTable("creator_boost_submissions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  platform: text("platform").notNull(),
  postUrl: text("post_url").notNull(),
  likesCount: integer("likes_count").notNull().default(0),
  accountName: text("account_name").notNull(),
  mediaIds: integer("media_ids").array().notNull().default([] as any),
  contact: text("contact"),
  note: text("note"),
  status: text("status").notNull().default("pending"),
  adminNote: text("admin_note"),
  rewardAmount: integer("reward_amount").notNull().default(318),
  reviewedBy: integer("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CreatorBoostSubmission = typeof creatorBoostSubmissionsTable.$inferSelect;
