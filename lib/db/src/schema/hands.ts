import {
  pgTable,
  text,
  serial,
  timestamp,
  integer,
  jsonb,
  index,
  unique,
  check,
  foreignKey,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { decksTable } from "./decks";
import { cardsTable } from "./cards";
import { combosTable } from "./combos";
import { tradesTable } from "./trades";
import type {
  CardParams,
  CompletionRuleKind,
  Direction,
  EventKind,
  JsonLogicRule,
  Lifecycle,
  NodeType,
  Readiness,
  Resolution,
  SnapshotKind,
  Threat,
} from "./types";

export const handsTable = pgTable("hands", {
  id: serial("id").primaryKey(),
  deckId: integer("deck_id").notNull().references(() => decksTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  timeframe: text("timeframe").notNull(),
  direction: text("direction").$type<Direction>().notNull(),
  lifecycle: text("lifecycle").$type<Lifecycle>().notNull().default("UNARMED"),
  // The hand is the outermost combo, so it declares a rule over its root children.
  completionRule: text("completion_rule").$type<CompletionRuleKind>().notNull(),
  threshold: integer("threshold"),
  resolution: text("resolution").$type<Resolution>(),
  tradeId: integer("trade_id").references(() => tradesTable.id, { onDelete: "set null" }),
  // Evaluator cache — recomputed on bar close, never the source of truth.
  cachedReadiness: text("cached_readiness").$type<Readiness>(),
  cachedMet: integer("cached_met"),
  cachedTotal: integer("cached_total"),
  cachedUnknown: integer("cached_unknown"),
  cachedThreat: text("cached_threat").$type<Threat>(),
  evaluatedAt: timestamp("evaluated_at", { withTimezone: true }),
  setAt: timestamp("set_at", { withTimezone: true }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  thesis: text("thesis"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (t) => [
  check(
    "hands_threshold_rule",
    sql`(${t.completionRule} = 'M_OF_N') = (${t.threshold} IS NOT NULL)`,
  ),
  check("hands_lifecycle_check", sql`${t.lifecycle} IN ('UNARMED', 'SET', 'LIVE', 'NEGATED', 'RESOLVED')`),
  check("hands_direction_check", sql`${t.direction} IN ('long', 'short')`),
  check(
    "hands_resolution_check",
    sql`${t.resolution} IS NULL OR ${t.resolution} IN ('target', 'stop', 'negated', 'manual', 'expired')`,
  ),
  check("hands_completion_rule_check", sql`${t.completionRule} IN ('ALL_OF', 'M_OF_N')`),
  check(
    "hands_cached_readiness_check",
    sql`${t.cachedReadiness} IS NULL OR ${t.cachedReadiness} IN ('PRIMING', 'PLAYABLE')`,
  ),
  check(
    "hands_cached_threat_check",
    sql`${t.cachedThreat} IS NULL OR ${t.cachedThreat} IN ('CLEAR', 'THREATENED')`,
  ),
  // Which hands a bar close must re-evaluate.
  index("hands_symbol_timeframe_active_idx")
    .on(t.symbol, t.timeframe)
    .where(sql`${t.lifecycle} IN ('UNARMED', 'SET', 'LIVE')`),
  // The "what's playable right now" query.
  index("hands_cached_readiness_unarmed_idx")
    .on(t.cachedReadiness)
    .where(sql`${t.lifecycle} = 'UNARMED'`),
]);

export const insertHandSchema = createInsertSchema(handsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertHand = z.infer<typeof insertHandSchema>;
export type Hand = typeof handsTable.$inferSelect;

export const handNodesTable = pgTable("hand_nodes", {
  id: serial("id").primaryKey(),
  handId: integer("hand_id").notNull().references(() => handsTable.id, { onDelete: "cascade" }),
  parentId: integer("parent_id"), // null at root; composite FK below keeps the parent in the same hand
  position: integer("position").notNull(),
  nodeType: text("node_type").$type<NodeType>().notNull(),
  comboId: integer("combo_id").references(() => combosTable.id, { onDelete: "set null" }), // null means ad-hoc group
  label: text("label"),
  completionRule: text("completion_rule").$type<CompletionRuleKind>(),
  threshold: integer("threshold"),
  cardId: integer("card_id").references((): AnyPgColumn => cardsTable.id, { onDelete: "restrict" }),
  paramsOverride: jsonb("params_override").$type<CardParams>(), // null means the card's printed params
  requirement: jsonb("requirement").$type<JsonLogicRule>(), // binds at play time
  requirementText: text("requirement_text"),
  prerequisiteHandId: integer("prerequisite_hand_id").references((): AnyPgColumn => handsTable.id, { onDelete: "restrict" }),
  requiredState: text("required_state").$type<Lifecycle>(),
}, (t) => [
  unique("hand_nodes_hand_id_id_key").on(t.handId, t.id),
  foreignKey({
    columns: [t.handId, t.parentId],
    foreignColumns: [t.handId, t.id],
    name: "hand_nodes_parent_fk",
  }).onDelete("cascade"),
  check(
    "hand_nodes_threshold_rule",
    sql`(${t.completionRule} = 'M_OF_N') = (${t.threshold} IS NOT NULL)`,
  ),
  check("hand_nodes_node_type_check", sql`${t.nodeType} IN ('COMBO', 'CARD_PLAY', 'CHAIN_LINK')`),
  check(
    "hand_nodes_completion_rule_check",
    sql`${t.completionRule} IS NULL OR ${t.completionRule} IN ('ALL_OF', 'M_OF_N')`,
  ),
  check(
    "hand_nodes_required_state_check",
    sql`${t.requiredState} IS NULL OR ${t.requiredState} IN ('UNARMED', 'SET', 'LIVE', 'NEGATED', 'RESOLVED')`,
  ),
  check(
    "hand_nodes_discriminant",
    sql`CASE ${t.nodeType}
      WHEN 'COMBO' THEN ${t.completionRule} IS NOT NULL
        AND ${t.cardId} IS NULL AND ${t.paramsOverride} IS NULL AND ${t.requirement} IS NULL
        AND ${t.prerequisiteHandId} IS NULL AND ${t.requiredState} IS NULL
      WHEN 'CARD_PLAY' THEN ${t.cardId} IS NOT NULL AND ${t.requirement} IS NOT NULL
        AND ${t.comboId} IS NULL AND ${t.label} IS NULL
        AND ${t.completionRule} IS NULL AND ${t.threshold} IS NULL
        AND ${t.prerequisiteHandId} IS NULL AND ${t.requiredState} IS NULL
      WHEN 'CHAIN_LINK' THEN ${t.prerequisiteHandId} IS NOT NULL AND ${t.requiredState} IS NOT NULL
        AND ${t.comboId} IS NULL AND ${t.label} IS NULL
        AND ${t.completionRule} IS NULL AND ${t.threshold} IS NULL
        AND ${t.cardId} IS NULL AND ${t.paramsOverride} IS NULL AND ${t.requirement} IS NULL
      ELSE false
    END`,
  ),
  index("hand_nodes_hand_id_parent_id_position_idx").on(t.handId, t.parentId, t.position),
]);

export const insertHandNodeSchema = createInsertSchema(handNodesTable).omit({
  id: true,
});

export type InsertHandNode = z.infer<typeof insertHandNodeSchema>;
export type HandNode = typeof handNodesTable.$inferSelect;

export const handEventsTable = pgTable("hand_events", {
  id: serial("id").primaryKey(),
  handId: integer("hand_id").notNull().references(() => handsTable.id, { onDelete: "cascade" }),
  kind: text("kind").$type<EventKind>().notNull(),
  fromLifecycle: text("from_lifecycle").$type<Lifecycle>(),
  toLifecycle: text("to_lifecycle").$type<Lifecycle>(),
  reason: text("reason"),
  actor: text("actor"),
  barTs: timestamp("bar_ts", { withTimezone: true }), // which close fired it
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("hand_events_kind_check", sql`${t.kind} IN ('LIFECYCLE', 'SIGNAL', 'COUNTER')`),
  check(
    "hand_events_from_lifecycle_check",
    sql`${t.fromLifecycle} IS NULL OR ${t.fromLifecycle} IN ('UNARMED', 'SET', 'LIVE', 'NEGATED', 'RESOLVED')`,
  ),
  check(
    "hand_events_to_lifecycle_check",
    sql`${t.toLifecycle} IS NULL OR ${t.toLifecycle} IN ('UNARMED', 'SET', 'LIVE', 'NEGATED', 'RESOLVED')`,
  ),
]);

export const insertHandEventSchema = createInsertSchema(handEventsTable).omit({
  id: true,
});

export type InsertHandEvent = z.infer<typeof insertHandEventSchema>;
export type HandEvent = typeof handEventsTable.$inferSelect;

// Append only. Rule 8 wants UPDATE and DELETE revoked in the database as well —
// that grant is not expressible here.
export const handSnapshotsTable = pgTable("hand_snapshots", {
  id: serial("id").primaryKey(),
  handId: integer("hand_id").notNull().references(() => handsTable.id, { onDelete: "cascade" }),
  kind: text("kind").$type<SnapshotKind>().notNull(),
  payload: jsonb("payload").notNull(), // frozen tree
  barTs: timestamp("bar_ts", { withTimezone: true }),
  takenAt: timestamp("taken_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("hand_snapshots_kind_check", sql`${t.kind} IN ('SET', 'RESOLVED')`),
]);

export const insertHandSnapshotSchema = createInsertSchema(handSnapshotsTable).omit({
  id: true,
});

export type InsertHandSnapshot = z.infer<typeof insertHandSnapshotSchema>;
export type HandSnapshot = typeof handSnapshotsTable.$inferSelect;
