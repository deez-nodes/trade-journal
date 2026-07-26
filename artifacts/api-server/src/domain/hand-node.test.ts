import { describe, it, expect } from "vitest";
import { evaluateNode } from "./hand-node";
import type { CardPlayNodeModel, ComboNodeModel, HandNodeModel } from "./hand-node";
import { allOf, mOfN } from "./completion-rule";
import type { EvalContext, FaceValue, Tristate } from "./types";
import type { Bar, Card } from "@workspace/db/schema";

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

/** values: cardId -> face value. verdicts: cardId -> what the rule engine returns. */
function ctxOf(values: Record<number, FaceValue>, verdicts: Record<number, Tristate> = {}): EvalContext {
  return {
    symbol: "BTC/USD",
    timeframe: "1h",
    barTs: new Date("2026-07-26T00:00:00.000Z"),
    window: [bar],
    indicators: {
      value: (card) => values[card.id] ?? null,
    },
    rules: {
      apply: (rule) => verdicts[(rule as { cardId: number }).cardId] ?? "UNMET",
    },
    graph: {
      lifecycleOf: () => undefined,
      prerequisitesOf: () => [],
    },
  };
}

function play(id: number, cardId: number, position = 0): CardPlayNodeModel {
  return {
    kind: "CARD_PLAY",
    id,
    position,
    card: cardOf(cardId),
    paramsOverride: null,
    requirement: { cardId },
    requirementText: null,
  };
}

function combo(id: number, rule: ComboNodeModel["rule"], children: HandNodeModel[]): ComboNodeModel {
  return { kind: "COMBO", id, position: 0, label: null, comboId: null, rule, children };
}

describe("evaluateNode - CARD_PLAY", () => {
  it("is MET when the rule engine says so", () => {
    const result = evaluateNode(play(10, 1), ctxOf({ 1: 42 }, { 1: "MET" }));
    expect(result).toMatchObject({ nodeId: 10, state: "MET", satisfied: true, met: 1, total: 1, unknown: 0 });
    expect(result.readiness).toBe("PLAYABLE");
    expect(result.firing).toEqual([]);
  });

  it("is UNMET when the rule engine says so", () => {
    const result = evaluateNode(play(10, 1), ctxOf({ 1: 42 }, { 1: "UNMET" }));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 0, total: 1, unknown: 0 });
    expect(result.readiness).toBe("PRIMING");
  });

  it("is UNKNOWN during warm-up and never reaches the rule engine", () => {
    let called = false;
    const ctx = ctxOf({ 1: null });
    ctx.rules = {
      apply: () => {
        called = true;
        return "MET";
      },
    };
    const result = evaluateNode(play(10, 1), ctx);
    expect(result).toMatchObject({ state: "UNKNOWN", satisfied: false, met: 0, total: 1, unknown: 1 });
    expect(called).toBe(false);
  });

  it("prefers paramsOverride over the card's printed params", () => {
    const seen: unknown[] = [];
    const ctx = ctxOf({ 1: 1 }, { 1: "MET" });
    ctx.indicators = {
      value: (_card, params) => {
        seen.push(params);
        return 1;
      },
    };
    const node = { ...play(10, 1), paramsOverride: { length: 21 } };
    evaluateNode(node, ctx);
    expect(seen).toEqual([{ length: 21 }]);
  });
});

describe("evaluateNode - COMBO", () => {
  it("counts direct children and satisfies ALL_OF", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2 }, { 1: "MET", 2: "MET" }));
    expect(result).toMatchObject({ state: "MET", satisfied: true, met: 2, total: 2, unknown: 0 });
    expect(result.children).toHaveLength(2);
  });

  it("reports m/n without satisfying ALL_OF", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2 }, { 1: "MET", 2: "UNMET" }));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 1, total: 2 });
  });

  it("satisfies M_OF_N below full count", () => {
    const node = combo(1, mOfN(2), [play(10, 1), play(11, 2), play(12, 3)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2, 3: 3 }, { 1: "MET", 2: "MET", 3: "UNMET" }));
    expect(result).toMatchObject({ state: "MET", satisfied: true, met: 2, total: 3 });
  });

  it("is UNKNOWN when warm-up could still satisfy the rule", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: null }, { 1: "MET" }));
    expect(result).toMatchObject({ state: "UNKNOWN", satisfied: false, met: 1, unknown: 1, total: 2 });
  });

  it("is UNMET when warm-up cannot rescue the rule", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2), play(12, 3)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2, 3: null }, { 1: "MET", 2: "UNMET" }));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 1, unknown: 1, total: 3 });
  });

  it("treats an empty combo as UNMET, not vacuously satisfied", () => {
    const result = evaluateNode(combo(1, allOf(), []), ctxOf({}));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 0, total: 0 });
    expect(result.readiness).toBe("PRIMING");
  });

  it("evaluates children in position order", () => {
    const node = combo(1, allOf(), [play(11, 2, 5), play(10, 1, 1)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2 }, { 1: "MET", 2: "MET" }));
    expect(result.children.map((c) => c.nodeId)).toEqual([10, 11]);
  });

  it("nests - a combo child rolls up as one unit", () => {
    const inner = combo(2, mOfN(1), [play(10, 1), play(11, 2)]);
    const outer = combo(1, allOf(), [inner, play(12, 3)]);
    const result = evaluateNode(outer, ctxOf({ 1: 1, 2: 2, 3: 3 }, { 1: "MET", 2: "UNMET", 3: "MET" }));
    expect(result).toMatchObject({ state: "MET", satisfied: true, met: 2, total: 2 });
    expect(result.children[0]).toMatchObject({ nodeId: 2, met: 1, total: 2, satisfied: true });
  });
});

describe("evaluateNode - CHAIN_LINK", () => {
  it("is MET when the prerequisite hand is in the required state", () => {
    const ctx = ctxOf({});
    ctx.graph = { lifecycleOf: () => "RESOLVED", prerequisitesOf: () => [] };
    const node: HandNodeModel = {
      kind: "CHAIN_LINK",
      id: 20,
      position: 0,
      prerequisiteHandId: 9,
      requiredState: "RESOLVED",
    };
    expect(evaluateNode(node, ctx)).toMatchObject({ nodeId: 20, state: "MET", met: 1, total: 1 });
  });

  it("is UNKNOWN when the prerequisite hand is not loaded", () => {
    const node: HandNodeModel = {
      kind: "CHAIN_LINK",
      id: 20,
      position: 0,
      prerequisiteHandId: 9,
      requiredState: "RESOLVED",
    };
    expect(evaluateNode(node, ctxOf({}))).toMatchObject({ state: "UNKNOWN", unknown: 1 });
  });
});
