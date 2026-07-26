import { pgTable, text, serial, timestamp, integer, jsonb, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { decksTable } from "./decks";
import { cardsTable } from "./cards";
import type { CompletionRuleKind, JsonLogicRule } from "./types";

export const combosTable = pgTable("combos", {
  id: serial("id").primaryKey(),
  deckId: integer("deck_id").notNull().references(() => decksTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  defaultCompletionRule: text("default_completion_rule").$type<CompletionRuleKind>().notNull(),
  defaultThreshold: integer("default_threshold"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (t) => [
  check(
    "combos_threshold_rule",
    sql`(${t.defaultCompletionRule} = 'M_OF_N') = (${t.defaultThreshold} IS NOT NULL)`,
  ),
  check("combos_default_completion_rule_check", sql`${t.defaultCompletionRule} IN ('ALL_OF', 'M_OF_N')`),
]);

export const insertComboSchema = createInsertSchema(combosTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCombo = z.infer<typeof insertComboSchema>;
export type Combo = typeof combosTable.$inferSelect;

export const comboMembersTable = pgTable("combo_members", {
  id: serial("id").primaryKey(),
  comboId: integer("combo_id").notNull().references(() => combosTable.id, { onDelete: "cascade" }),
  cardId: integer("card_id").notNull().references(() => cardsTable.id, { onDelete: "restrict" }),
  position: integer("position").notNull(),
  defaultRequirement: jsonb("default_requirement").$type<JsonLogicRule>().notNull(), // printed line, overridable at play
});

export const insertComboMemberSchema = createInsertSchema(comboMembersTable).omit({
  id: true,
});

export type InsertComboMember = z.infer<typeof insertComboMemberSchema>;
export type ComboMember = typeof comboMembersTable.$inferSelect;
