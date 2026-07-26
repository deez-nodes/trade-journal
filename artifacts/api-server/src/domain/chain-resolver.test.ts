import { describe, it, expect } from "vitest";
import { resolveChainLink, assertAcyclic } from "./chain-resolver";
import type { HandGraphPort } from "./types";
import type { Lifecycle } from "@workspace/db/schema";

function graphOf(
  lifecycles: Record<number, Lifecycle>,
  prerequisites: Record<number, number[]> = {},
): HandGraphPort {
  return {
    lifecycleOf: (handId) => lifecycles[handId],
    prerequisitesOf: (handId) => prerequisites[handId] ?? [],
  };
}

describe("resolveChainLink", () => {
  it("is MET when the prerequisite is in the required state", () => {
    expect(resolveChainLink(2, "RESOLVED", graphOf({ 2: "RESOLVED" }))).toBe("MET");
  });

  it("is UNMET when the prerequisite is in some other state", () => {
    expect(resolveChainLink(2, "RESOLVED", graphOf({ 2: "LIVE" }))).toBe("UNMET");
  });

  it("is UNKNOWN when the prerequisite hand is not loaded", () => {
    expect(resolveChainLink(99, "RESOLVED", graphOf({ 2: "LIVE" }))).toBe("UNKNOWN");
  });
});

describe("assertAcyclic", () => {
  it("accepts a prerequisite that does not lead back", () => {
    expect(() => assertAcyclic(1, 2, graphOf({}, { 2: [3], 3: [] }))).not.toThrow();
  });

  it("rejects a hand depending on itself", () => {
    expect(() => assertAcyclic(1, 1, graphOf({}))).toThrow(/cannot depend on itself/);
  });

  it("rejects a direct cycle", () => {
    expect(() => assertAcyclic(1, 2, graphOf({}, { 2: [1] }))).toThrow(/cycle/);
  });

  it("rejects a transitive cycle", () => {
    expect(() => assertAcyclic(1, 2, graphOf({}, { 2: [3], 3: [4], 4: [1] }))).toThrow(/cycle/);
  });

  it("terminates on a pre-existing cycle that does not include the new edge", () => {
    expect(() => assertAcyclic(1, 2, graphOf({}, { 2: [3], 3: [2] }))).not.toThrow();
  });
});
