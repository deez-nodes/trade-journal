import type { Card, Counter, Lifecycle, Threat } from "@workspace/db/schema";
import type { CompletionRule } from "./completion-rule";
import type { EvalContext, HandState, NodeResult } from "./types";
import type { ComboNodeModel, HandNodeModel } from "./hand-node";
import { evaluateNode } from "./hand-node";
import { evaluateCounters } from "./counter-evaluator";
import { project } from "./state-projector";

export interface HandModel {
  id: number;
  lifecycle: Lifecycle;
  rule: CompletionRule;
  roots: HandNodeModel[];
  counters: Counter[];
}

export function evaluateHand(hand: HandModel, ctx: EvalContext): HandState {
  // The hand is the outermost combo. Node id 0 is the hand itself; serial ids start at 1.
  const virtualRoot: ComboNodeModel = {
    kind: "COMBO",
    id: 0,
    position: 0,
    label: null,
    comboId: null,
    rule: hand.rule,
    children: hand.roots,
  };
  const root = evaluateNode(virtualRoot, ctx);

  const cardsById = new Map<number, Card>();
  const nodesByCard = new Map<number, number[]>();
  collectCards(hand.roots, cardsById, nodesByCard);

  // A hand-scoped counter belongs to exactly one hand; drop any that belong to another
  // before the counter pass, or its firing would corrupt this hand's threat.
  const scopedCounters = hand.counters.filter((c) => c.cardId !== null || c.handId === hand.id);
  const firing = evaluateCounters(scopedCounters, ctx, cardsById);
  attachFiring(root, firingByNode(firing, nodesByCard));

  const threat: Threat = firing.length > 0 ? "THREATENED" : "CLEAR";

  return {
    lifecycle: hand.lifecycle,
    readiness: root.readiness,
    met: root.met,
    total: root.total,
    unknown: root.unknown,
    threat,
    firing,
    presented: project(hand.lifecycle, root.readiness, threat),
    root,
  };
}

function collectCards(
  nodes: readonly HandNodeModel[],
  cardsById: Map<number, Card>,
  nodesByCard: Map<number, number[]>,
): void {
  for (const node of nodes) {
    if (node.kind === "CARD_PLAY") {
      cardsById.set(node.card.id, node.card);
      const ids = nodesByCard.get(node.card.id) ?? [];
      ids.push(node.id);
      nodesByCard.set(node.card.id, ids);
    } else if (node.kind === "COMBO") {
      collectCards(node.children, cardsById, nodesByCard);
    }
  }
}

function firingByNode(
  firing: readonly Counter[],
  nodesByCard: ReadonlyMap<number, number[]>,
): Map<number, Counter[]> {
  const byNode = new Map<number, Counter[]>();
  for (const counter of firing) {
    if (counter.cardId === null) continue;
    for (const nodeId of nodesByCard.get(counter.cardId) ?? []) {
      const list = byNode.get(nodeId) ?? [];
      list.push(counter);
      byNode.set(nodeId, list);
    }
  }
  return byNode;
}

function attachFiring(result: NodeResult, byNode: ReadonlyMap<number, Counter[]>): void {
  result.firing = byNode.get(result.nodeId) ?? [];
  for (const child of result.children) attachFiring(child, byNode);
}
