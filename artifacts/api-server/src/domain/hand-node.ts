import type { Card, CardParams, JsonLogicRule, Lifecycle } from "@workspace/db/schema";
import type { CompletionRule } from "./completion-rule";
import type { EvalContext, NodeResult, Tristate } from "./types";
import { resolveChainLink } from "./chain-resolver";
import { requirementData } from "./eval-data";

export interface ComboNodeModel {
  kind: "COMBO";
  id: number;
  position: number;
  label: string | null;
  comboId: number | null;
  rule: CompletionRule;
  children: HandNodeModel[];
}

export interface CardPlayNodeModel {
  kind: "CARD_PLAY";
  id: number;
  position: number;
  card: Card;
  paramsOverride: CardParams | null;
  requirement: JsonLogicRule;
  requirementText: string | null;
}

export interface ChainLinkNodeModel {
  kind: "CHAIN_LINK";
  id: number;
  position: number;
  prerequisiteHandId: number;
  requiredState: Lifecycle;
}

export type HandNodeModel = ComboNodeModel | CardPlayNodeModel | ChainLinkNodeModel;

export function evaluateNode(node: HandNodeModel, ctx: EvalContext): NodeResult {
  switch (node.kind) {
    case "CARD_PLAY":
      return leaf(node.id, evaluateCardPlay(node, ctx));
    case "CHAIN_LINK":
      return leaf(node.id, resolveChainLink(node.prerequisiteHandId, node.requiredState, ctx.graph));
    case "COMBO":
      return evaluateCombo(node, ctx);
  }
}

function evaluateCardPlay(node: CardPlayNodeModel, ctx: EvalContext): Tristate {
  const params = node.paramsOverride ?? node.card.printedParams;
  const value = ctx.indicators.value(node.card, params, ctx.window);
  if (value === null) return "UNKNOWN";
  return ctx.rules.apply(node.requirement, requirementData(value, ctx));
}

function evaluateCombo(node: ComboNodeModel, ctx: EvalContext): NodeResult {
  const ordered = [...node.children].sort((a, b) => a.position - b.position);
  const children = ordered.map((child) => evaluateNode(child, ctx));
  const total = children.length;
  const met = children.filter((c) => c.state === "MET").length;
  const unknown = children.filter((c) => c.state === "UNKNOWN").length;

  // An empty combo is not confluence, so it never satisfies vacuously.
  const satisfied = total > 0 && node.rule.isSatisfied(met, total);
  const state: Tristate = satisfied
    ? "MET"
    : total > 0 && node.rule.isSatisfied(met + unknown, total)
      ? "UNKNOWN"
      : "UNMET";

  return {
    nodeId: node.id,
    state,
    satisfied,
    met,
    total,
    unknown,
    readiness: satisfied ? "PLAYABLE" : "PRIMING",
    firing: [],
    children,
  };
}

function leaf(nodeId: number, state: Tristate): NodeResult {
  const satisfied = state === "MET";
  return {
    nodeId,
    state,
    satisfied,
    met: satisfied ? 1 : 0,
    total: 1,
    unknown: state === "UNKNOWN" ? 1 : 0,
    readiness: satisfied ? "PLAYABLE" : "PRIMING",
    firing: [],
    children: [],
  };
}
