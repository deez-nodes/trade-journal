import type { Lifecycle, Readiness, Threat } from "@workspace/db/schema";
import type { PresentedState } from "./types";

/** The only place the ADR's seven labels appear. Everything upstream works in three axes. */
export function project(lifecycle: Lifecycle, readiness: Readiness, threat: Threat): PresentedState {
  switch (lifecycle) {
    case "UNARMED":
      return readiness === "PLAYABLE" ? "Playable" : "Priming";
    case "SET":
      return "Set";
    case "LIVE":
      return threat === "THREATENED" ? "Threatened" : "Live";
    case "NEGATED":
      return "Negated";
    case "RESOLVED":
      return "Resolved";
    default: {
      const unexpected: never = lifecycle;
      throw new Error(`project: unhandled lifecycle ${String(unexpected)}`);
    }
  }
}
