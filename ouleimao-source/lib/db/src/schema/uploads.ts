import { pgTable, serial, integer, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const uploadsMediaTable = pgTable("uploads_media", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").references(() => usersTable.id),
  mediaKey: text("media_key").notNull(),
  mediaUrl: text("media_url").notNull(),
  kind: varchar("kind", { length: 16 }).notNull().default("image"),
  mimeType: varchar("mime_type", { length: 128 }),
  sizeBytes: integer("size_bytes"),
  width: integer("width"),
  height: integer("height"),
  duration: integer("duration"),
  sourcePage: varchar("source_page", { length: 64 }),
  status: varchar("status", { length: 16 }).notNull().default("active"),
  // V7.6-B6: 媒体审核状态机（pending / safe / rejected / review）
  moderationStatus: varchar("moderation_status", { length: 16 }).notNull().default("safe"),
  moderationReason: text("moderation_reason"),
  moderatedAt: timestamp("moderated_at", { withTimezone: true }),
  moderatedBy: integer("moderated_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
