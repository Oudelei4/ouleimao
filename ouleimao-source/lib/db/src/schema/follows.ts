import { pgTable, serial, integer, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";

export const userFollowsTable = pgTable("user_follows", {
  id: serial("id").primaryKey(),
  followerId: integer("follower_id").notNull(),
  followingId: integer("following_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  uqFollowerFollowing: uniqueIndex("uq_user_follows_follower_following").on(t.followerId, t.followingId),
  idxFollowing: index("idx_user_follows_following").on(t.followingId),
  idxFollower: index("idx_user_follows_follower").on(t.followerId),
}));

export type UserFollow = typeof userFollowsTable.$inferSelect;
