import type { Lifecycle } from "@workspace/db/schema";
import type { HandGraphPort, Tristate } from "./types";

/** A chain link is MET when its prerequisite hand sits in exactly the required state. */
export function resolveChainLink(
  prerequisiteHandId: number,
  requiredState: Lifecycle,
  graph: HandGraphPort,
): Tristate {
  const actual = graph.lifecycleOf(prerequisiteHandId);
  if (actual === undefined) return "UNKNOWN";
  return actual === requiredState ? "MET" : "UNMET";
}

/** Cycle reachability is not expressible in SQL, so it is checked here before insert. */
export function assertAcyclic(handId: number, prerequisiteHandId: number, graph: HandGraphPort): void {
  if (handId === prerequisiteHandId) {
    throw new Error(`hand ${handId} cannot depend on itself`);
  }
  const seen = new Set<number>();
  const queue: number[] = [prerequisiteHandId];
  while (queue.length > 0) {
    const current = queue.shift() as number;
    if (current === handId) {
      throw new Error(`chain cycle: hand ${handId} is reachable from prerequisite ${prerequisiteHandId}`);
    }
    if (seen.has(current)) continue;
    seen.add(current);
    queue.push(...graph.prerequisitesOf(current));
  }
}
