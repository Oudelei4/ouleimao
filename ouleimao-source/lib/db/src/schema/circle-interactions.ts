import { pgTable, serial, integer, text, boolean, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";

export const circleLikesTable = pgTable("circle_likes", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  userId: integer("user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("uniq_circle_like").on(t.postId, t.userId),
  index("idx_circle_like_user").on(t.userId),
]);

export const circleFavoritesTable = pgTable("circle_favorites", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  userId: integer("user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("uniq_circle_favorite").on(t.postId, t.userId),
  index("idx_circle_favorite_user").on(t.userId),
]);

export const circleCommentsTable = pgTable("circle_comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  userId: integer("user_id").notNull(),
  content: text("content").notNull(),
  parentId: integer("parent_id"),
  replyToUserId: integer("reply_to_user_id"),
  isHidden: boolean("is_hidden").notNull().default(false),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("idx_circle_comment_post").on(t.postId, t.createdAt),
  index("idx_circle_comment_user").on(t.userId),
]);

export type CircleLike = typeof circleLikesTable.$inferSelect;
export type CircleFavorite = typeof circleFavoritesTable.$inferSelect;
export type CircleComment = typeof circleCommentsTable.$inferSelect;
