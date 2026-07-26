import { describe, it, expect } from "vitest";
import { evaluateCounters } from "./counter-evaluator";
import type { EvalContext, FaceValue, Tristate } from "./types";
import type { Bar, Card, Counter } from "@workspace/db/schema";

const bar: Bar = {
  source: "test",
  symbol: "BTC/USD",
  timeframe: "1h",
  ts: new Date("2026-07-26T00:00:00.000Z"),
  open: "100.00000000",
  high: "110.00000000",
  low: "90.00000000",
  close: "105.00000000",
  volume: "1000.00000000",
};

function cardOf(id: number): Card {
  return {
    id,
    deckId: 1,
    key: `card-${id}`,
    name: `Card ${id}`,
    indicator: "RSI",
    category: "indicator",
    valueType: "numeric",
    printedParams: { length: 14 },
    description: null,
    createdAt: new Date("2026-07-26T00:00:00.000Z"),
    updatedAt: new Date("2026-07-26T00:00:00.000Z"),
  };
}

function counterOf(id: number, cardId: number | null, handId: number | null): Counter {
  return {
    id,
    cardId,
    handId,
    name: `counter-${id}`,
    expression: { counterId: id },
    severity: "warn",
    description: null,
  };
}

function ctxOf(values: Record<number, FaceValue>, verdicts: Record<number, Tristate>): EvalContext {
  return {
    symbol: "BTC/USD",
    timeframe: "1h",
    barTs: new Date("2026-07-26T00:00:00.000Z"),
    window: [bar],
    indicators: { value: (card) => values[card.id] ?? null },
    rules: { apply: (rule) => verdicts[(rule as { counterId: number }).counterId] ?? "UNMET" },
    graph: { lifecycleOf: () => undefined, prerequisitesOf: () => [] },
  };
}

describe("evaluateCounters", () => {
  it("returns a card-scoped counter that fires", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    const firing = evaluateCounters(counters, ctxOf({ 5: 80 }, { 1: "MET" }), cards);
    expect(firing.map((c) => c.id)).toEqual([1]);
  });

  it("omits a card-scoped counter that does not fire", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 5: 80 }, { 1: "UNMET" }), cards)).toEqual([]);
  });

  it("does not fire on UNKNOWN", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 5: 80 }, { 1: "UNKNOWN" }), cards)).toEqual([]);
  });

  it("skips a counter whose card is not played in this hand", () => {
    const counters = [counterOf(1, 99, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 99: 80 }, { 1: "MET" }), cards)).toEqual([]);
  });

  it("cannot fire a card-scoped counter during warm-up", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 5: null }, { 1: "MET" }), cards)).toEqual([]);
  });

  it("evaluates a hand-scoped counter with no card - ADR finding B", () => {
    const counters = [counterOf(1, null, 3)];
    const firing = evaluateCounters(counters, ctxOf({}, { 1: "MET" }), new Map());
    expect(firing.map((c) => c.id)).toEqual([1]);
  });

  it("hands the rule engine a null value for a hand-scoped counter", () => {
    const seen: Array<Record<string, unknown>> = [];
    const ctx = ctxOf({}, { 1: "MET" });
    ctx.rules = {
      apply: (_rule, data) => {
        seen.push(data as Record<string, unknown>);
        return "MET";
      },
    };
    evaluateCounters([counterOf(1, null, 3)], ctx, new Map());
    expect(seen[0]).toMatchObject({ value: null, close: 105, symbol: "BTC/USD" });
  });

  it("returns every firing counter, preserving input order", () => {
    const counters = [counterOf(1, null, 3), counterOf(2, null, 3), counterOf(3, null, 3)];
    const firing = evaluateCounters(counters, ctxOf({}, { 1: "MET", 2: "UNMET", 3: "MET" }), new Map());
    expect(firing.map((c) => c.id)).toEqual([1, 3]);
  });
});
