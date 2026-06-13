import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const conversationsTable = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userAId: integer("user_a_id").notNull(),
  userBId: integer("user_b_id").notNull(),
  relatedTaskId: integer("related_task_id"),
  relatedOrderId: integer("related_order_id"),
  relatedServiceId: integer("related_service_id"),
  relatedResourceId: integer("related_resource_id"),
  relatedCardId: integer("related_card_id"),
  lastMessage: text("last_message").notNull().default(""),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
  unreadCountA: integer("unread_count_a").notNull().default(0),
  unreadCountB: integer("unread_count_b").notNull().default(0),
  quoteAmount: integer("quote_amount"),
  isEscrowed: boolean("is_escrowed").notNull().default(false),
  conversationStatus: text("conversation_status").notNull().default("咨询中"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messagesTable = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  senderId: integer("sender_id").notNull(),
  type: text("type").notNull().default("text"),
  content: text("content").notNull(),
  quoteData: jsonb("quote_data"),
  deliveryData: jsonb("delivery_data"),
  mediaIds: integer("media_ids").array(),
  payload: jsonb("payload"),
  // V8.2-A1: 报价状态跟踪
  quoteStatus: text("quote_status").default("pending"),
  quoteExpiresAt: timestamp("quote_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messagesTable).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messagesTable.$inferSelect;
