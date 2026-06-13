import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  nickname: text("nickname").notNull(),
  avatar: text("avatar"),
  role: text("role").notNull().default("user"),
  account: text("account").unique(),
  handle: text("handle").unique().notNull(),
  passwordHash: text("password_hash"),
  phone: text("phone"),
  email: text("email"),
  emailVerified: boolean("email_verified").notNull().default(false),
  creditScore: integer("credit_score").notNull().default(100),
  hasDeposit: boolean("has_deposit").notNull().default(false),
  isVerified: boolean("is_verified").notNull().default(false),
  bio: text("bio"),
  skills: text("skills").array().notNull().default([]),
  aiTools: text("ai_tools").array().notNull().default([]),
  userRoleIntent: text("user_role_intent"),
  location: text("location"),
  gender: text("gender").notNull().default("undisclosed"),
  acceptStatus: text("accept_status").notNull().default("open"),
  supportPhased: boolean("support_phased").notNull().default(false),
  supportLongVideo: boolean("support_long_video").notNull().default(false),
  orderCount: integer("order_count").notNull().default(0),
  goodRating: text("good_rating").notNull().default("0"),
  onTimeRate: text("on_time_rate").notNull().default("0"),
  avgResponseTime: text("avg_response_time").notNull().default("24小时内"),
  status: text("status").notNull().default("active"),
  mutedUntil: timestamp("muted_until", { withTimezone: true }),
  bannedUntil: timestamp("banned_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userSessionsTable = pgTable("user_sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
