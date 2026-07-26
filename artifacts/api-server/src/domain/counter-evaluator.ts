import type { Card, Counter } from "@workspace/db/schema";
import type { EvalContext } from "./types";
import { requirementData } from "./eval-data";

/** A sibling of the hand evaluator, not a branch inside it — counters are their own pass (rule 5). */
export function evaluateCounters(
  counters: readonly Counter[],
  ctx: EvalContext,
  cardsById: ReadonlyMap<number, Card>,
): Counter[] {
  const firing: Counter[] = [];
  for (const counter of counters) {
    if (counter.cardId === null) {
      if (ctx.rules.apply(counter.expression, requirementData(null, ctx)) === "MET") {
        firing.push(counter);
      }
      continue;
    }
    const card = cardsById.get(counter.cardId);
    if (card === undefined) continue;
    const value = ctx.indicators.value(card, card.printedParams, ctx.window);
    if (value === null) continue;
    if (ctx.rules.apply(counter.expression, requirementData(value, ctx)) === "MET") {
      firing.push(counter);
    }
  }
  return firing;
}
