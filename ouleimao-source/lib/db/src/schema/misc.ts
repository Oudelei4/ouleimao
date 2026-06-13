import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

export const clarificationsTable = pgTable("clarifications", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull(),
  userId: integer("user_id").notNull(),
  question: text("question").notNull(),
  answer: text("answer"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const clarificationRepliesTable = pgTable("clarification_replies", {
  id: serial("id").primaryKey(),
  clarificationId: integer("clarification_id").notNull(),
  taskId: integer("task_id").notNull(),
  userId: integer("user_id").notNull(),
  content: text("content").notNull(),
  replyToUserId: integer("reply_to_user_id"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const commentsTable = pgTable("comments", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull(),
  userId: integer("user_id").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const worksTable = pgTable("works", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  coverUrl: text("cover_url"),
  videoUrl: text("video_url"),
  category: text("category").notNull(),
  tags: text("tags").array().notNull().default([]),
  likeCount: integer("like_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviewsTable = pgTable("reviews", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  reviewerId: integer("reviewer_id").notNull(),
  targetId: integer("target_id").notNull(),
  rating: integer("rating").notNull(),
  content: text("content").notNull(),
  tags: text("tags").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reportsTable = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id").notNull(),
  targetType: text("target_type").notNull(),
  targetId: integer("target_id").notNull(),
  category: text("category"),
  reason: text("reason").notNull(),
  description: text("description").notNull(),
  mediaIds: integer("media_ids").array().notNull().default([] as any),
  conversationId: integer("conversation_id"),
  orderId: integer("order_id"),
  status: text("status").notNull().default("pending"),
  adminNote: text("admin_note"),
  handledBy: integer("handled_by"),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  relatedId: integer("related_id"),
  relatedType: text("related_type"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const walletsTable = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  available: integer("available").notNull().default(0),
  escrowed: integer("escrowed").notNull().default(0),
  pending: integer("pending").notNull().default(0),
  frozenDeposit: integer("frozen_deposit").notNull().default(0),
  taskDeposit: integer("task_deposit").notNull().default(0),
  baseDepositStatus: text("base_deposit_status").notNull().default("未缴"),
  totalEarned: integer("total_earned").notNull().default(0),
  platformFeeTotal: integer("platform_fee_total").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(),
  amount: integer("amount").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("已完成"),
  relatedOrderId: integer("related_order_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: integer("target_id").notNull(),
  note: text("note"),
  reason: text("reason"),
  beforeSnapshot: jsonb("before_snapshot"),
  afterSnapshot: jsonb("after_snapshot"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const categoriesTable = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  parentId: integer("parent_id"),
  icon: text("icon"),
  sortOrder: integer("sort_order").notNull().default(0),
  // V7.8-A1: 软禁用，前台不展示；后台仍可见
  isHidden: boolean("is_hidden").notNull().default(false),
});

export const taskSubmissionsTable = pgTable("task_submissions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  isHidden: boolean("is_hidden").notNull().default(false),
  category: text("category").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  budgetType: text("budget_type").notNull().default("negotiable"),
  budgetMin: integer("budget_min"),
  budgetMax: integer("budget_max"),
  budgetFixed: integer("budget_fixed"),
  deadline: text("deadline"),
  needVideo: boolean("need_video").notNull().default(false),
  videoDuration: text("video_duration"),
  videoType: text("video_type"),
  referenceLinks: text("reference_links"),
  contactName: text("contact_name"),
  contactWechat: text("contact_wechat"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  allowNegotiate: boolean("allow_negotiate").notNull().default(true),
  needExclusive: boolean("need_exclusive").notNull().default(false),
  needCommercial: boolean("need_commercial").notNull().default(false),
  noShowcase: boolean("no_showcase").notNull().default(false),
  mediaIds: integer("media_ids").array().notNull().default([]),
  status: text("status").notNull().default("待处理"),
  adminNote: text("admin_note"),
  // V5.8: 运营推荐字段
  isHomeRecommended: boolean("is_home_recommended").notNull().default(false),
  isHotDirection: boolean("is_hot_direction").notNull().default(false),
  isOfficialExample: boolean("is_official_example").notNull().default(false),
  isFeatured: boolean("is_featured").notNull().default(false),
  isToolRescue: boolean("is_tool_rescue").notNull().default(false),
  audienceTag: text("audience_tag"),
  operatorNote: text("operator_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const providerApplicationsTable = pgTable("provider_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  nickname: text("nickname").notNull(),
  teamOrIndividual: text("team_or_individual").notNull().default("individual"),
  expertise: text("expertise").array().notNull().default([]),
  aiTools: text("ai_tools").notNull(),
  portfolioLinks: text("portfolio_links").notNull(),
  mediaIds: integer("media_ids").array().notNull().default([]),
  taskTypes: text("task_types").array().notNull().default([]),
  priceMin: integer("price_min"),
  priceMax: integer("price_max"),
  supportVideo: boolean("support_video").notNull().default(false),
  supportLongVideo: boolean("support_long_video").notNull().default(false),
  supportPhased: boolean("support_phased").notNull().default(false),
  contactWechat: text("contact_wechat"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  willingDeposit: boolean("willing_deposit").notNull().default(false),
  selfIntro: text("self_intro"),
  status: text("status").notNull().default("待审核"),
  adminNote: text("admin_note"),
  // V5.8: 创作者技能多选标签
  skills: text("skills").array().notNull().default([]),
  // V5.8: 运营推荐
  isHomeRecommended: boolean("is_home_recommended").notNull().default(false),
  // V6.6.6: 接单状态 open=接单中 / limited=只接合适需求 / busy=暂停接单
  acceptStatus: text("accept_status").notNull().default("open"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userActivityLogsTable = pgTable("user_activity_logs", {
  id: serial("id").primaryKey(),
  actorUserId: integer("actor_user_id").notNull(),
  actorRole: text("actor_role").notNull().default("user"),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: integer("target_id"),
  relatedTaskId: integer("related_task_id"),
  relatedApplicationId: integer("related_application_id"),
  relatedOrderIntentId: integer("related_order_intent_id"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const matchmakingRecordsTable = pgTable("matchmaking_records", {
  id: serial("id").primaryKey(),
  submissionId: integer("submission_id"),
  providerId: integer("provider_id"),
  note: text("note"),
  contactStatus: text("contact_status").notNull().default("未联系"),
  result: text("result"),
  adminId: integer("admin_id").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// V7.8-D1: 平台配置 KV 表（持久化存储，替代内存变量）
export const systemConfigTable = pgTable("system_config", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: integer("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
