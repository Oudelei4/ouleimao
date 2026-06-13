import { pgTable, serial, text, integer, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const announcementsTable = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  kind: text("kind").notNull().default("normal"),
  startAt: timestamp("start_at", { withTimezone: true }),
  endAt: timestamp("end_at", { withTimezone: true }),
  pinned: boolean("pinned").notNull().default(false),
  popup: boolean("popup").notNull().default(false),
  alsoNotify: boolean("also_notify").notNull().default(false),
  status: text("status").notNull().default("draft"),
  createdBy: integer("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const announcementReadsTable = pgTable("announcement_reads", {
  id: serial("id").primaryKey(),
  announcementId: integer("announcement_id").notNull(),
  userId: integer("user_id").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  uniqAnnUser: uniqueIndex("uniq_ann_user").on(t.announcementId, t.userId),
}));

export type Announcement = typeof announcementsTable.$inferSelect;
export type AnnouncementRead = typeof announcementReadsTable.$inferSelect;
