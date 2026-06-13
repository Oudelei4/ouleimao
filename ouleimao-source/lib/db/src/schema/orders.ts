import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull(),
  buyerId: integer("buyer_id").notNull(),
  sellerId: integer("seller_id").notNull(),
  amount: integer("amount").notNull(),
  platformFee: integer("platform_fee").notNull().default(0),
  status: text("status").notNull().default("待付款托管"),
  paymentStatus: text("payment_status").notNull().default("未支付"),
  isPhased: boolean("is_phased").notNull().default(false),
  stageCount: integer("stage_count").notNull().default(1),
  revisionCount: integer("revision_count").notNull().default(2),
  usedRevisions: integer("used_revisions").notNull().default(0),
  deliverables: text("deliverables").notNull().default(""),
  ownershipNotes: text("ownership_notes"),
  depositAmount: integer("deposit_amount"),
  deadline: text("deadline").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orderStagesTable = pgTable("order_stages", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  stageIndex: integer("stage_index").notNull(),
  name: text("name").notNull(),
  amount: integer("amount").notNull(),
  deliverables: text("deliverables").notNull(),
  deadline: text("deadline").notNull(),
  status: text("status").notNull().default("待开始"),
  allowRevision: boolean("allow_revision").notNull().default(true),
  acceptanceCriteria: text("acceptance_criteria"),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;
export type OrderStage = typeof orderStagesTable.$inferSelect;
