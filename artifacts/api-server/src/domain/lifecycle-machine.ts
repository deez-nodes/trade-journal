import type { Lifecycle, Readiness, Resolution, SnapshotKind } from "@workspace/db/schema";

export interface LifecycleGuardInput {
  readiness: Readiness;
  tradeId: number | null;
  resolution: Resolution | null;
  /** Arm while still PRIMING. Requires a reason, recorded on the event. */
  force?: boolean;
}

export interface TransitionInput {
  handId: number;
  from: Lifecycle;
  to: Lifecycle;
  reason: string | null;
  barTs: Date | null;
  guard: LifecycleGuardInput;
}

export interface LifecycleTransition {
  handId: number;
  kind: "LIFECYCLE";
  fromLifecycle: Lifecycle;
  toLifecycle: Lifecycle;
  reason: string | null;
  barTs: Date | null;
  /** Non-null means the caller must capture this snapshot as part of the transition. Rule 8. */
  snapshot: SnapshotKind | null;
}

const LEGAL: Record<Lifecycle, readonly Lifecycle[]> = {
  UNARMED: ["SET"],
  SET: ["LIVE", "UNARMED", "NEGATED"],
  LIVE: ["NEGATED", "RESOLVED"],
  NEGATED: ["RESOLVED"],
  RESOLVED: [],
};

export function canTransition(from: Lifecycle, to: Lifecycle, guard: LifecycleGuardInput): boolean {
  if (!LEGAL[from]?.includes(to)) return false;
  if (to === "SET" && guard.readiness !== "PLAYABLE" && guard.force !== true) return false;
  if (to === "LIVE" && guard.tradeId === null) return false;
  if (to === "RESOLVED" && guard.resolution === null) return false;
  return true;
}

function snapshotFor(to: Lifecycle): SnapshotKind | null {
  if (to === "SET") return "SET";
  if (to === "RESOLVED") return "RESOLVED";
  return null;
}

export function transition(input: TransitionInput): LifecycleTransition {
  const { handId, from, to, reason, barTs, guard } = input;
  if (!canTransition(from, to, guard)) {
    throw new Error(`illegal lifecycle transition ${from} to ${to}`);
  }
  if (guard.force === true && to === "SET" && (reason === null || reason.trim() === "")) {
    throw new Error("force requires a reason");
  }
  return {
    handId,
    kind: "LIFECYCLE",
    fromLifecycle: from,
    toLifecycle: to,
    reason,
    barTs,
    snapshot: snapshotFor(to),
  };
}
