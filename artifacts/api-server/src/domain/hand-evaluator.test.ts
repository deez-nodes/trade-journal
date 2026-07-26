import { describe, it, expect } from "vitest";
import { evaluateHand } from "./hand-evaluator";
import type { HandModel } from "./hand-evaluator";
import type { CardPlayNodeModel, ComboNodeModel } from "./hand-node";
import { allOf, mOfN } from "./completion-rule";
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

function counterOf(id: number, cardId: number | null, handId: number | null = cardId === null ? 1 : null): Counter {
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

function play(id: number, cardId: number): CardPlayNodeModel {
  return {
    kind: "CARD_PLAY",
    id,
    position: id,
    card: cardOf(cardId),
    paramsOverride: null,
    requirement: { cardId },
    requirementText: null,
  };
}

/** Requirements key off `cardId`, counters key off `counterId`, so one fake serves both passes. */
function ctxOf(values: Record<number, FaceValue>, verdicts: Record<string, Tristate>): EvalContext {
  return {
    symbol: "BTC/USD",
    timeframe: "1h",
    barTs: new Date("2026-07-26T00:00:00.000Z"),
    window: [bar],
    indicators: { value: (card) => values[card.id] ?? null },
    rules: {
      apply: (rule) => {
        const r = rule as { cardId?: number; counterId?: number };
        if (r.counterId !== undefined) return verdicts[`counter:${r.counterId}`] ?? "UNMET";
        return verdicts[`card:${r.cardId}`] ?? "UNMET";
      },
    },
    graph: { lifecycleOf: () => undefined, prerequisitesOf: () => [] },
  };
}

function handOf(over: Partial<HandModel> = {}): HandModel {
  return {
    id: 1,
    lifecycle: "UNARMED",
    rule: allOf(),
    roots: [play(1, 10), play(2, 11)],
    counters: [],
    ...over,
  };
}

describe("evaluateHand", () => {
  it("presents Playable when the root rule is satisfied", () => {
    const state = evaluateHand(
      handOf(),
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET" }),
    );
    expect(state.readiness).toBe("PLAYABLE");
    expect(state.presented).toBe("Playable");
    expect(state).toMatchObject({ met: 2, total: 2, unknown: 0, threat: "CLEAR" });
  });

  it("presents Priming with an m/n count", () => {
    const state = evaluateHand(
      handOf(),
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "UNMET" }),
    );
    expect(state.presented).toBe("Priming");
    expect(state).toMatchObject({ met: 1, total: 2 });
  });

  it("counts warm-up separately from failure", () => {
    const state = evaluateHand(handOf(), ctxOf({ 10: 1, 11: null }, { "card:10": "MET" }));
    expect(state).toMatchObject({ met: 1, total: 2, unknown: 1 });
    expect(state.presented).toBe("Priming");
  });

  it("honours an M_OF_N root rule", () => {
    const hand = handOf({ rule: mOfN(1) });
    const state = evaluateHand(hand, ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "UNMET" }));
    expect(state.presented).toBe("Playable");
  });

  it("is Playable and Threatened at once - rule 5", () => {
    const hand = handOf({ counters: [counterOf(7, 10)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:7": "MET" }),
    );
    expect(state.presented).toBe("Playable");
    expect(state.threat).toBe("THREATENED");
    expect(state.firing.map((c) => c.id)).toEqual([7]);
  });

  it("labels a LIVE hand Threatened when a counter fires", () => {
    const hand = handOf({ lifecycle: "LIVE", counters: [counterOf(7, 10)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:7": "MET" }),
    );
    expect(state.presented).toBe("Threatened");
  });

  it("attaches a firing card-scoped counter to the node that plays the card", () => {
    const hand = handOf({ counters: [counterOf(7, 10)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:7": "MET" }),
    );
    const nodes = state.root.children;
    expect(nodes.find((n) => n.nodeId === 1)?.firing.map((c) => c.id)).toEqual([7]);
    expect(nodes.find((n) => n.nodeId === 2)?.firing).toEqual([]);
  });

  it("keeps a hand-scoped counter off every node but on the hand", () => {
    const hand = handOf({ counters: [counterOf(8, null)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:8": "MET" }),
    );
    expect(state.firing.map((c) => c.id)).toEqual([8]);
    expect(state.root.children.every((n) => n.firing.length === 0)).toBe(true);
    expect(state.root.firing).toEqual([]);
  });

  it("gives the synthesised root node id 0", () => {
    const state = evaluateHand(handOf(), ctxOf({ 10: 1, 11: 2 }, {}));
    expect(state.root.nodeId).toBe(0);
  });

  it("is Priming, not Playable, when the hand has no roots", () => {
    const state = evaluateHand(handOf({ roots: [] }), ctxOf({}, {}));
    expect(state.presented).toBe("Priming");
    expect(state).toMatchObject({ met: 0, total: 0 });
  });

  it("carries lifecycle through untouched", () => {
    const state = evaluateHand(handOf({ lifecycle: "NEGATED" }), ctxOf({ 10: 1, 11: 2 }, {}));
    expect(state.lifecycle).toBe("NEGATED");
    expect(state.presented).toBe("Negated");
  });

  it("ignores a hand-scoped counter that belongs to a different hand", () => {
    // handOf() builds hand id 1; this counter is scoped to hand 999.
    const hand = handOf({ counters: [counterOf(9, null, 999)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:9": "MET" }),
    );
    expect(state.threat).toBe("CLEAR");
    expect(state.firing).toEqual([]);
  });

  it("recurses into a nested COMBO to collect cards and attach a firing counter", () => {
    const nested: ComboNodeModel = {
      kind: "COMBO",
      id: 5,
      position: 2,
      label: null,
      comboId: null,
      rule: allOf(),
      children: [play(3, 20)],
    };
    const hand = handOf({ roots: [play(1, 10), nested], counters: [counterOf(7, 20)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 20: 1 }, { "card:10": "MET", "card:20": "MET", "counter:7": "MET" }),
    );
    expect(state.threat).toBe("THREATENED");
    const comboResult = state.root.children.find((n) => n.nodeId === 5);
    const nestedCardResult = comboResult?.children.find((n) => n.nodeId === 3);
    expect(nestedCardResult?.firing.map((c) => c.id)).toEqual([7]);
  });
});
