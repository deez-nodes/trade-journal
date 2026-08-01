import { describe, expect, it } from "vitest";
import { computePnl } from "./trade-serializer";

describe("computePnl", () => {
  it("returns an open outcome with null pnl when there is no exit price", () => {
    expect(computePnl("long", 100, null, 10)).toEqual({
      pnl: null,
      pnlPercent: null,
      outcome: "open",
    });
    expect(computePnl("long", 100, undefined, 10)).toEqual({
      pnl: null,
      pnlPercent: null,
      outcome: "open",
    });
  });

  it("computes a winning long trade", () => {
    const result = computePnl("long", 100, 110, 10);
    expect(result.pnl).toBe(100); // (110 - 100) * 10
    expect(result.pnlPercent).toBeCloseTo(10);
    expect(result.outcome).toBe("win");
  });

  it("computes a losing long trade", () => {
    const result = computePnl("long", 100, 90, 10);
    expect(result.pnl).toBe(-100);
    expect(result.pnlPercent).toBeCloseTo(-10);
    expect(result.outcome).toBe("loss");
  });

  it("computes a winning short trade (price drops)", () => {
    const result = computePnl("short", 100, 90, 10);
    expect(result.pnl).toBe(100); // sign flips for short
    expect(result.pnlPercent).toBeCloseTo(10);
    expect(result.outcome).toBe("win");
  });

  it("computes a losing short trade (price rises)", () => {
    const result = computePnl("short", 100, 110, 10);
    expect(result.pnl).toBe(-100);
    expect(result.pnlPercent).toBeCloseTo(-10);
    expect(result.outcome).toBe("loss");
  });

  it("treats an unchanged price as breakeven", () => {
    const result = computePnl("long", 100, 100, 10);
    expect(result.pnl).toBe(0);
    expect(result.pnlPercent).toBe(0);
    expect(result.outcome).toBe("breakeven");
  });

  it("scales dollar pnl by the contract multiplier but not percent return", () => {
    const result = computePnl("long", 100, 110, 2, 50);
    expect(result.pnl).toBe(1000); // (110 - 100) * 2 * 50
    expect(result.pnlPercent).toBeCloseTo(10); // unaffected by multiplier
  });
});
