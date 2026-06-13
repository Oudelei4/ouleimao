import { pgTable, serial, integer, text, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

export const providerCapabilitiesTable = pgTable("provider_capabilities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  capabilityTypes: jsonb("capability_types").notNull().default([]),
  intro: text("intro"),
  priceHint: text("price_hint"),
  deliveryTime: text("delivery_time"),
  caseUrl: text("case_url"),
  receiveMatches: boolean("receive_matches").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ProviderCapability = typeof providerCapabilitiesTable.$inferSelect;
