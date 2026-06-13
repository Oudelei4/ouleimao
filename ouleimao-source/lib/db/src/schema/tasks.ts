import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tasksTable = pgTable("tasks", {
  id: serial("id").primaryKey(),
  publisherId: integer("publisher_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  budgetType: text("budget_type").notNull().default("fixed"),
  budgetMin: integer("budget_min"),
  budgetMax: integer("budget_max"),
  budgetFixed: integer("budget_fixed"),
  deadline: text("deadline").notNull(),
  isUrgent: boolean("is_urgent").notNull().default(false),
  needDeposit: boolean("need_deposit").notNull().default(false),
  depositAmount: integer("deposit_amount"),
  allowPhased: boolean("allow_phased").notNull().default(false),
  allowNegotiate: boolean("allow_negotiate").notNull().default(true),
  publicComments: boolean("public_comments").notNull().default(true),
  deliverables: text("deliverables"),
  revisionCount: integer("revision_count"),
  ownershipNotes: text("ownership_notes"),
  status: text("status").notNull().default("招募中"),
  publishMode: text("publish_mode").notNull().default("quick"),
  refImages: text("ref_images").array().notNull().default([]),
  mediaIds: integer("media_ids").array().notNull().default([]),
  videoType: text("video_type"),
  videoDuration: text("video_duration"),
  videoRatio: text("video_ratio"),
  platform: text("platform"),
  needScript: boolean("need_script").notNull().default(false),
  needVoiceover: boolean("need_voiceover").notNull().default(false),
  needSubtitle: boolean("need_subtitle").notNull().default(false),
  isCommercial: boolean("is_commercial").notNull().default(false),
  isExclusive: boolean("is_exclusive").notNull().default(false),
  applicationCount: integer("application_count").notNull().default(0),
  commentCount: integer("comment_count").notNull().default(0),
  clarificationCount: integer("clarification_count").notNull().default(0),
  // V6.0 内测：官方示例标识，用于在列表/详情显示"官方示例"徽与说明
  isOfficialExample: boolean("is_official_example").notNull().default(false),
  // V7.3：接单后几天内完成（1-365，可空表示"可协商"）
  deliveryDays: integer("delivery_days"),
  // V7.3：作者侧软删与可见性（公开列表会过滤；后台仍可见）
  isClosed: boolean("is_closed").notNull().default(false),
  isHidden: boolean("is_hidden").notNull().default(false),
  isDeleted: boolean("is_deleted").notNull().default(false),
  // V7.8-D1: 履约保障要求（none/suggested/required），买家发布时设置
  guaranteeRequirement: text("guarantee_requirement").notNull().default("none"),
  // V8.2-A: 智能匹配标签
  matchTags: jsonb("match_tags").notNull().default([]),
  recommendedProviderTypes: jsonb("recommended_provider_types").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTaskSchema = createInsertSchema(tasksTable).omit({ id: true, createdAt: true });
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasksTable.$inferSelect;
