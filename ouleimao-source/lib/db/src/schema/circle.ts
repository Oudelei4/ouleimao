import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const circlePostsTable = pgTable("circle_posts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  channel: text("channel").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  tags: text("tags").array().notNull().default([]),
  // V7.6-B6: 帖子可挂图（信息流缩略图 + 详情大图）
  mediaIds: integer("media_ids").array().notNull().default([]),
  likes: integer("likes").notNull().default(0),
  replies: integer("replies").notNull().default(0),
  isPinned: boolean("is_pinned").notNull().default(false),
  isOfficial: boolean("is_official").notNull().default(false),
  isHot: boolean("is_hot").notNull().default(false),
  isHidden: boolean("is_hidden").notNull().default(false),
  hiddenByAdmin: boolean("hidden_by_admin").notNull().default(false),
  hiddenBy: integer("hidden_by"),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  hiddenReason: text("hidden_reason"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  riskLevel: text("risk_level").notNull().default("none"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profanityWordsTable = pgTable("profanity_words", {
  id: serial("id").primaryKey(),
  word: text("word").notNull().unique(),
  category: text("category").notNull().default("引流"),
  severity: text("severity").notNull().default("medium"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messageRiskLogsTable = pgTable("message_risk_logs", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id"),
  senderId: integer("sender_id").notNull(),
  receiverId: integer("receiver_id"),
  content: text("content").notNull(),
  riskLevel: text("risk_level").notNull(),
  matchedWords: text("matched_words").array().notNull().default([]),
  status: text("status").notNull().default("待审核"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CirclePost = typeof circlePostsTable.$inferSelect;
export type ProfanityWord = typeof profanityWordsTable.$inferSelect;
