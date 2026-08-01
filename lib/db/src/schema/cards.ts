import { pgTable, text, serial, timestamp, integer, jsonb, unique, check, type AnyPgColumn } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { decksTable } from "./decks";
import { handsTable } from "./hands";
import type { CardCategory, CardParams, JsonLogicRule, Severity, ValueType } from "./types";

export const cardsTable = pgTable("cards", {
  id: serial("id").primaryKey(),
  deckId: integer("deck_id").notNull().references(() => decksTable.id, { onDelete: "cascade" }),
  key: text("key").notNull(), // stable slug; cross-deck identity rides on this, not the id
  name: text("name").notNull(),
  indicator: text("indicator"), // trading-signals class name; null for macro/price cards
  category: text("category").$type<CardCategory>().notNull(),
  valueType: text("value_type").$type<ValueType>().notNull(),
  printedParams: jsonb("printed_params").$type<CardParams>().notNull().default({}),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (t) => [
  unique("cards_deck_id_key_key").on(t.deckId, t.key),
  check("cards_category_check", sql`${t.category} IN ('indicator', 'derivative', 'macro', 'price', 'manual')`),
  check("cards_value_type_check", sql`${t.valueType} IN ('numeric', 'boolean', 'categorical')`),
]);

export const insertCardSchema = createInsertSchema(cardsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCard = z.infer<typeof insertCardSchema>;
export type Card = typeof cardsTable.$inferSelect;

export const countersTable = pgTable("counters", {
  id: serial("id").primaryKey(),
  cardId: integer("card_id").references(() => cardsTable.id, { onDelete: "cascade" }),
  // Hand scope, approved 2026-07-26 — ADR finding B.
  handId: integer("hand_id").references((): AnyPgColumn => handsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  expression: jsonb("expression").$type<JsonLogicRule>().notNull(),
  severity: text("severity").$type<Severity>().notNull(),
  description: text("description"),
}, (t) => [
  check("counters_scope_xor", sql`num_nonnulls(${t.cardId}, ${t.handId}) = 1`),
  check("counters_severity_check", sql`${t.severity} IN ('info', 'warn', 'critical')`),
]);

export const insertCounterSchema = createInsertSchema(countersTable).omit({
  id: true,
});

export type InsertCounter = z.infer<typeof insertCounterSchema>;
export type Counter = typeof countersTable.$inferSelect;
