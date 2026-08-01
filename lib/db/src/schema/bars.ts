import { pgTable, text, timestamp, numeric, primaryKey, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Stored so rule 8 re-testing is reproducible. Studies recompute from these on demand;
// there is deliberately no indicator_values table.
export const barsTable = pgTable("bars", {
  source: text("source").notNull(),
  symbol: text("symbol").notNull(),
  timeframe: text("timeframe").notNull(),
  ts: timestamp("ts", { withTimezone: true }).notNull(),
  open: numeric("open", { precision: 18, scale: 8 }).notNull(),
  high: numeric("high", { precision: 18, scale: 8 }).notNull(),
  low: numeric("low", { precision: 18, scale: 8 }).notNull(),
  close: numeric("close", { precision: 18, scale: 8 }).notNull(),
  volume: numeric("volume", { precision: 28, scale: 8 }).notNull(),
}, (t) => [
  primaryKey({ name: "bars_pkey", columns: [t.source, t.symbol, t.timeframe, t.ts] }),
  // The indicator warm-up window scan.
  index("bars_symbol_timeframe_ts_idx").on(t.symbol, t.timeframe, t.ts.desc()),
]);

export const insertBarSchema = createInsertSchema(barsTable);

export type InsertBar = z.infer<typeof insertBarSchema>;
export type Bar = typeof barsTable.$inferSelect;
