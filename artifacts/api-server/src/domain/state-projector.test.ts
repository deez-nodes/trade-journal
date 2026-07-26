import { describe, it, expect } from "vitest";
import { project } from "./state-projector";
import type { Lifecycle } from "@workspace/db/schema";

describe("project", () => {
  it("shows Priming and Playable while UNARMED, regardless of threat", () => {
    expect(project("UNARMED", "PRIMING", "CLEAR")).toBe("Priming");
    expect(project("UNARMED", "PRIMING", "THREATENED")).toBe("Priming");
    expect(project("UNARMED", "PLAYABLE", "CLEAR")).toBe("Playable");
    expect(project("UNARMED", "PLAYABLE", "THREATENED")).toBe("Playable");
  });

  it("shows Set regardless of readiness or threat", () => {
    expect(project("SET", "PRIMING", "CLEAR")).toBe("Set");
    expect(project("SET", "PLAYABLE", "THREATENED")).toBe("Set");
  });

  it("turns threat into the label only while LIVE", () => {
    expect(project("LIVE", "PLAYABLE", "CLEAR")).toBe("Live");
    expect(project("LIVE", "PLAYABLE", "THREATENED")).toBe("Threatened");
  });

  it("shows the terminal states regardless of the other two axes", () => {
    expect(project("NEGATED", "PRIMING", "THREATENED")).toBe("Negated");
    expect(project("RESOLVED", "PLAYABLE", "CLEAR")).toBe("Resolved");
  });

  it("satisfies rule 5 - a hand is Playable and Threatened at once", () => {
    // The label is Playable; the threat rides alongside it as a badge.
    expect(project("UNARMED", "PLAYABLE", "THREATENED")).toBe("Playable");
  });

  it("throws loudly on a lifecycle string outside the union, instead of returning undefined", () => {
    expect(() => project("BOGUS" as Lifecycle, "PRIMING", "CLEAR")).toThrow(/BOGUS/);
  });
});
