import type { CompletionRuleKind } from "@workspace/db/schema";

/** Turns a (met, total) count into satisfied or not. The only thing that decides Priming vs Playable. */
export interface CompletionRule {
  readonly kind: CompletionRuleKind;
  isSatisfied(met: number, total: number): boolean;
  describe(): string;
  validate(childCount: number): void;
}

export function allOf(): CompletionRule {
  return {
    kind: "ALL_OF",
    isSatisfied: (met, total) => met === total,
    describe: () => "all",
    validate: () => {},
  };
}

export function mOfN(threshold: number): CompletionRule {
  if (!Number.isInteger(threshold) || threshold < 1) {
    throw new Error(`M_OF_N threshold must be a positive integer, got ${threshold}`);
  }
  return {
    kind: "M_OF_N",
    isSatisfied: (met) => met >= threshold,
    describe: () => `${threshold} of N`,
    validate: (childCount) => {
      if (threshold > childCount) {
        throw new Error(`M_OF_N threshold ${threshold} exceeds child count ${childCount}`);
      }
    },
  };
}

/** Mirrors the `(completion_rule = 'M_OF_N') = (threshold IS NOT NULL)` check on combos, hand_nodes, and hands. */
export function completionRuleFor(kind: CompletionRuleKind, threshold: number | null): CompletionRule {
  if (kind === "M_OF_N") {
    if (threshold === null) throw new Error("M_OF_N requires a threshold");
    return mOfN(threshold);
  }
  if (threshold !== null) throw new Error("ALL_OF must not carry a threshold");
  return allOf();
}
