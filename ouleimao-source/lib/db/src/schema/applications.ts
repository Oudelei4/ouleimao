import { pgTable, serial, text, integer, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const applicationsTable = pgTable("applications", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull(),
  applicantId: integer("applicant_id").notNull(),
  quoteAmount: integer("quote_amount").notNull(),
  period: text("period").notNull(),
  deliverables: text("deliverables").notNull(),
  revisionCount: integer("revision_count").notNull().default(2),
  supportPhased: boolean("support_phased").notNull().default(false),
  needDeposit: boolean("need_deposit").notNull().default(false),
  depositAmount: integer("deposit_amount"),
  ownershipNotes: text("ownership_notes"),
  description: text("description").notNull(),
  status: text("status").notNull().default("待审核"),
  // V5.9: 方案完整字段
  planNotes: text("plan_notes"),
  needBuyerProvide: text("need_buyer_provide"),
  allowShowcase: boolean("allow_showcase").notNull().default(true),
  isOfficialExample: boolean("is_official_example").notNull().default(false),
  selectedAt: timestamp("selected_at", { withTimezone: true }),
  // V6.4: 买家对方案的兴趣标记（感兴趣 / 不合适 / null）
  interestStatus: text("interest_status"),
  // V6.4: 完整度分（用于排序），0-100
  completenessScore: integer("completeness_score").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// V5.9: 订单意向（不接真实支付，仅状态流转）
// V7.6-C2-A: 加取消协商字段（双方确认取消流程）
export const orderIntentsTable = pgTable("order_intents", {
  id: serial("id").primaryKey(),
  buyerId: integer("buyer_id").notNull(),
  creatorId: integer("creator_id").notNull(),
  taskId: integer("task_id").notNull(),
  proposalId: integer("proposal_id").notNull(),
  title: text("title").notNull(),
  amount: integer("amount").notNull(),
  period: text("period").notNull(),
  deliverables: text("deliverables").notNull(),
  revisionCount: integer("revision_count").notNull().default(2),
  status: text("status").notNull().default("待确认方案"),
  conversationId: integer("conversation_id"),
  adminNote: text("admin_note"),
  followStatus: text("follow_status").notNull().default("待跟进"),
  // 取消协商：申请方 userId / 取消原因 / 申请时间
  cancelRequestedBy: integer("cancel_requested_by"),
  cancelReason: text("cancel_reason"),
  cancelRequestedAt: timestamp("cancel_requested_at", { withTimezone: true }),
  // V7.8-J2.3: 取消申诉（另一方拒绝取消 → 进入平台仲裁）
  cancelRejectedBy: integer("cancel_rejected_by"),
  cancelRejectReason: text("cancel_reject_reason"),
  cancelDisputedAt: timestamp("cancel_disputed_at", { withTimezone: true }),
  // V8.1-D2: 服务方履约保证金状态字段
  providerDepositId: integer("provider_deposit_id"),
  providerDepositStatus: text("provider_deposit_status").notNull().default("none"),
  providerDepositDeadlineAt: timestamp("provider_deposit_deadline_at", { withTimezone: true }),
  buyerPaymentDeadlineAt: timestamp("buyer_payment_deadline_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  // V5.9.2 并发安全：同一 task 下「待确认方案/待付款托管/已转为正式订单」最多 1 条活跃意向
  uniqActivePerTask: uniqueIndex("uniq_active_order_intent_per_task")
    .on(t.taskId)
    .where(sql`status IN ('待确认方案','待付款托管','已转为正式订单')`),
}));

export type OrderIntent = typeof orderIntentsTable.$inferSelect;

export const insertApplicationSchema = createInsertSchema(applicationsTable).omit({ id: true, createdAt: true });
export type InsertApplication = z.infer<typeof insertApplicationSchema>;
export type Application = typeof applicationsTable.$inferSelect;
