import { describe, it, expect } from "vitest";
import { canTransition, transition } from "./lifecycle-machine";
import type { LifecycleGuardInput } from "./lifecycle-machine";
import type { Lifecycle } from "@workspace/db/schema";

const ready: LifecycleGuardInput = {
  readiness: "PLAYABLE",
  tradeId: null,
  resolution: null,
};

describe("canTransition", () => {
  it("allows UNARMED to SET only when PLAYABLE", () => {
    expect(canTransition("UNARMED", "SET", ready)).toBe(true);
    expect(canTransition("UNARMED", "SET", { ...ready, readiness: "PRIMING" })).toBe(false);
  });

  it("allows a forced arm while still PRIMING", () => {
    expect(canTransition("UNARMED", "SET", { ...ready, readiness: "PRIMING", force: true })).toBe(true);
  });

  it("requires a trade id to go LIVE", () => {
    expect(canTransition("SET", "LIVE", ready)).toBe(false);
    expect(canTransition("SET", "LIVE", { ...ready, tradeId: 7 })).toBe(true);
  });

  it("requires a resolution to reach RESOLVED", () => {
    expect(canTransition("LIVE", "RESOLVED", ready)).toBe(false);
    expect(canTransition("LIVE", "RESOLVED", { ...ready, resolution: "target" })).toBe(true);
  });

  it("allows NEGATED to RESOLVED - ADR finding C", () => {
    expect(canTransition("NEGATED", "RESOLVED", { ...ready, resolution: "negated" })).toBe(true);
  });

  it("allows LIVE to NEGATED but not the reverse", () => {
    expect(canTransition("LIVE", "NEGATED", ready)).toBe(true);
    expect(canTransition("NEGATED", "LIVE", ready)).toBe(false);
  });

  it("returns false, not a throw, for a lifecycle string outside the table", () => {
    expect(canTransition("BOGUS" as Lifecycle, "SET", ready)).toBe(false);
  });

  it("allows disarming SET back to UNARMED", () => {
    expect(canTransition("SET", "UNARMED", ready)).toBe(true);
  });

  it("rejects edges that are not on the diagram", () => {
    expect(canTransition("UNARMED", "LIVE", ready)).toBe(false);
    expect(canTransition("UNARMED", "RESOLVED", { ...ready, resolution: "manual" })).toBe(false);
    expect(canTransition("RESOLVED", "LIVE", ready)).toBe(false);
    expect(canTransition("LIVE", "SET", ready)).toBe(false);
  });
});

describe("transition", () => {
  it("produces a LIFECYCLE event", () => {
    const at = new Date("2026-07-26T00:00:00.000Z");
    const event = transition({
      handId: 3,
      from: "UNARMED",
      to: "SET",
      reason: "armed by hand",
      barTs: at,
      guard: ready,
    });
    expect(event).toEqual({
      handId: 3,
      kind: "LIFECYCLE",
      fromLifecycle: "UNARMED",
      toLifecycle: "SET",
      reason: "armed by hand",
      barTs: at,
      snapshot: "SET",
    });
  });

  it("demands a snapshot on SET and on RESOLVED, and nowhere else", () => {
    const base = { handId: 1, barTs: null, reason: null };
    expect(transition({ ...base, from: "UNARMED", to: "SET", guard: ready }).snapshot).toBe("SET");
    expect(
      transition({ ...base, from: "LIVE", to: "RESOLVED", guard: { ...ready, resolution: "stop" } }).snapshot,
    ).toBe("RESOLVED");
    expect(transition({ ...base, from: "SET", to: "UNARMED", guard: ready }).snapshot).toBe(null);
    expect(transition({ ...base, from: "SET", to: "NEGATED", guard: ready }).snapshot).toBe(null);
  });

  it("throws on an illegal transition", () => {
    expect(() =>
      transition({ handId: 1, from: "UNARMED", to: "LIVE", reason: null, barTs: null, guard: ready }),
    ).toThrow(/UNARMED to LIVE/);
  });

  it("requires a reason when force is used", () => {
    expect(() =>
      transition({
        handId: 1,
        from: "UNARMED",
        to: "SET",
        reason: null,
        barTs: null,
        guard: { ...ready, readiness: "PRIMING", force: true },
      }),
    ).toThrow(/force requires a reason/);
  });
});
