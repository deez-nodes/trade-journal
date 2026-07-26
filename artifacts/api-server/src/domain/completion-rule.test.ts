import { describe, it, expect } from "vitest";
import { allOf, mOfN, completionRuleFor } from "./completion-rule";

describe("allOf", () => {
  it("is satisfied only when every child is met", () => {
    expect(allOf().isSatisfied(3, 3)).toBe(true);
    expect(allOf().isSatisfied(2, 3)).toBe(false);
  });

  it("is vacuously satisfied over zero children", () => {
    expect(allOf().isSatisfied(0, 0)).toBe(true);
  });

  it("accepts any child count", () => {
    expect(() => allOf().validate(0)).not.toThrow();
  });

  it("describes itself", () => {
    expect(allOf().describe()).toBe("all");
    expect(allOf().kind).toBe("ALL_OF");
  });
});

describe("mOfN", () => {
  it("is satisfied at or above the threshold", () => {
    expect(mOfN(2).isSatisfied(1, 3)).toBe(false);
    expect(mOfN(2).isSatisfied(2, 3)).toBe(true);
    expect(mOfN(2).isSatisfied(3, 3)).toBe(true);
  });

  it("rejects a threshold larger than the child count", () => {
    expect(() => mOfN(5).validate(3)).toThrow(/threshold 5 exceeds child count 3/);
    expect(() => mOfN(3).validate(3)).not.toThrow();
  });

  it("rejects a non-positive or fractional threshold at construction", () => {
    expect(() => mOfN(0)).toThrow(/positive integer/);
    expect(() => mOfN(-1)).toThrow(/positive integer/);
    expect(() => mOfN(1.5)).toThrow(/positive integer/);
  });

  it("describes itself", () => {
    expect(mOfN(2).describe()).toBe("2 of N");
    expect(mOfN(2).kind).toBe("M_OF_N");
  });
});

describe("completionRuleFor", () => {
  it("builds ALL_OF when threshold is null", () => {
    expect(completionRuleFor("ALL_OF", null).kind).toBe("ALL_OF");
  });

  it("builds M_OF_N when threshold is present", () => {
    expect(completionRuleFor("M_OF_N", 2).kind).toBe("M_OF_N");
  });

  it("mirrors the database check constraint in both directions", () => {
    expect(() => completionRuleFor("M_OF_N", null)).toThrow(/M_OF_N requires a threshold/);
    expect(() => completionRuleFor("ALL_OF", 2)).toThrow(/ALL_OF must not carry a threshold/);
  });
});
