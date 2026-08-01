# Card Rules Domain Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the pure domain layer of the card rules framework — the roll-up traversal, completion rules, state projection, lifecycle machine, chain resolution, and counter evaluation — with no database, no HTTP, and no external market data.

**Architecture:** Everything here is a pure function over plain data. The schema layer (already committed, `lib/db/src/schema/`) supplies row types via **type-only** imports. Anything impure — indicator math, JSONLogic evaluation, hand lookups — enters through a port interface defined in `domain/types.ts` and is supplied by the caller. That is what makes the whole layer unit-testable with hand-built fakes and zero I/O.

**Tech Stack:** TypeScript 5.9 (ESM, `moduleResolution: bundler`), vitest 4.1.10, `@workspace/db` for row types only.

## Global Constraints

Every task's requirements implicitly include this section.

- **Domain layer stays pure — no Drizzle, no Express, no I/O, no `async`.** (DESIGN-001 §9)
- **Every import from `@workspace/db/schema` MUST be `import type`.** Type-only imports are erased under `isolatedModules`, which keeps the domain runtime-free of Drizzle and keeps vitest from having to resolve the db package at runtime.
- **All new files live under `artifacts/api-server/src/domain/`.** Tests are colocated as `*.test.ts` beside the file they test.
- **`Tristate` is exactly `"MET" | "UNMET" | "UNKNOWN"`.** Indicator warm-up produces `UNKNOWN`; that is not a failed requirement. (DESIGN-001 §4)
- **`FaceValue` is `number | boolean | string | null`.** `string` carries categorical reads (Wyckoff phase, volume-profile shape, market regime); `null` means no value yet — either a study warming up or a `manual` card the user has not attested. `null` always yields `UNKNOWN` and never reaches the rule engine.
- **How a `manual` card's value is obtained is NOT this plan's problem.** `IndicatorPort` is the single "what does this card read right now" seam; an adapter in the eval layer decides whether that means computing from bars or reading a user attestation. Do not add an attestation port, table, or branch to the domain layer.
- **The seven presented labels are exactly:** `Priming`, `Playable`, `Set`, `Live`, `Threatened`, `Negated`, `Resolved`. No others. (DESIGN-001 §2)
- **The three axes never collapse into one enum:** `lifecycle` (stored), `readiness` (computed), `threat` (computed). `StateProjector` is the only place the seven labels appear.
- **Counters are legal at BOTH card scope and hand scope** (`counters.card_id` XOR `counters.hand_id`) — user-approved 2026-07-26, ADR finding B.
- **`NEGATED → RESOLVED` is legal.** `RESOLVED` is the single terminal state; `hands.resolution` carries the reason — user-approved 2026-07-26, ADR finding C.
- **Drizzle `numeric` columns deserialize as `string`, not `number`.** Every OHLCV field must go through `Number(...)` before it reaches JSONLogic.
- **Comments stay sparse in logic files** — match the density of `lib/db/src/schema/trades.ts`. The exception is `domain/types.ts`, the vocabulary file, where a short line explaining a non-obvious semantic (why `UNKNOWN` is warm-up rather than failure, what `null` means) earns its place. Everywhere else: a comment only where the code cannot say it itself. (User decision 2026-07-26, resolving a reviewer finding against the earlier blanket rule.)
- **Never run `drizzle-kit push`, `pnpm --filter @workspace/db run push`, or any command that mutates a database.**
- tsconfig in force (from `tsconfig.base.json`): `isolatedModules`, `strictNullChecks`, `noImplicitAny`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `target: es2022`. Note `strict` is **not** on and `noUnusedLocals` is **false**.

### Deviations from DESIGN-001 §4, decided here

§4 draws the node model as an abstract class `HandNode` with three subclasses. This plan implements it as a **discriminated union plus a pure `evaluateNode` function** instead. Behaviour is identical, it matches the repo's class-free style, and it makes exhaustiveness a compile-time check under `noFallthroughCasesInSwitch`. Two additions to §4's `NodeResult`:

- **`state: Tristate` is added.** §4 has only `satisfied: boolean` plus an `unknown` count, which cannot express "this combo is not satisfied yet but could still become satisfied once warm-up data arrives". `state` makes the roll-up composable; `satisfied` is retained.
- **`firing: Counter[]` is populated by `hand-evaluator`, not by `evaluateNode`.** Counters are a separate pass (DESIGN-001 §4: "CounterEvaluator is a sibling of HandEvaluator, not a branch inside it"), so `evaluateNode` always returns `firing: []` and the hand evaluator attaches results afterward.

---

### Task 1: vitest harness + CompletionRule

**Files:**
- Create: `artifacts/api-server/vitest.config.ts`
- Modify: `artifacts/api-server/package.json` (add `vitest` devDependency and `test` script)
- Modify: `package.json` (add root `test` script)
- Create: `artifacts/api-server/src/domain/completion-rule.ts`
- Test: `artifacts/api-server/src/domain/completion-rule.test.ts`

**Interfaces:**
- Consumes: `CompletionRuleKind` from `@workspace/db/schema` (type-only). It is exactly `"ALL_OF" | "M_OF_N"`.
- Produces: `interface CompletionRule { readonly kind: CompletionRuleKind; isSatisfied(met: number, total: number): boolean; describe(): string; validate(childCount: number): void }`, plus factories `allOf(): CompletionRule`, `mOfN(threshold: number): CompletionRule`, and `completionRuleFor(kind: CompletionRuleKind, threshold: number | null): CompletionRule`.

- [ ] **Step 1: Add vitest to the api-server package**

In `artifacts/api-server/package.json`, add to `devDependencies` (keep alphabetical order — it goes after `thread-stream`):

```json
    "vitest": "^4.1.10"
```

And add to `scripts`, after `"typecheck"`:

```json
    "test": "vitest run"
```

- [ ] **Step 2: Add the root test script**

In the root `package.json`, add to `scripts`:

```json
    "test": "pnpm -r --if-present run test"
```

- [ ] **Step 3: Create the vitest config**

Create `artifacts/api-server/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
```

Note: globals are deliberately **off**. Every test file imports `describe`, `it`, `expect` from `"vitest"` explicitly.

- [ ] **Step 4: Install**

Run: `pnpm install`
Expected: exits 0, `vitest` appears under `artifacts/api-server`.

- [ ] **Step 5: Write the failing test**

Create `artifacts/api-server/src/domain/completion-rule.test.ts`:

```ts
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
```

- [ ] **Step 6: Run the test to verify it fails**

Run: `pnpm --filter @workspace/api-server run test`
Expected: FAIL — cannot resolve `./completion-rule`.

- [ ] **Step 7: Write the implementation**

Create `artifacts/api-server/src/domain/completion-rule.ts`:

```ts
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

/** Mirrors the `(completion_rule = 'M_OF_N') = (threshold IS NOT NULL)` check on combos and hand_nodes. */
export function completionRuleFor(kind: CompletionRuleKind, threshold: number | null): CompletionRule {
  if (kind === "M_OF_N") {
    if (threshold === null) throw new Error("M_OF_N requires a threshold");
    return mOfN(threshold);
  }
  if (threshold !== null) throw new Error("ALL_OF must not carry a threshold");
  return allOf();
}
```

- [ ] **Step 8: Run the test to verify it passes**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS, 11 tests.

- [ ] **Step 9: Typecheck**

Run: `pnpm --filter @workspace/api-server run typecheck`
Expected: exits 0.

- [ ] **Step 10: Commit**

```bash
git add artifacts/api-server/package.json artifacts/api-server/vitest.config.ts artifacts/api-server/src/domain/completion-rule.ts artifacts/api-server/src/domain/completion-rule.test.ts package.json pnpm-lock.yaml
git commit -m "feat(domain): add vitest harness and CompletionRule"
```

---

### Task 2: Domain types + StateProjector

**Files:**
- Create: `artifacts/api-server/src/domain/types.ts`
- Create: `artifacts/api-server/src/domain/state-projector.ts`
- Test: `artifacts/api-server/src/domain/state-projector.test.ts`

**Interfaces:**
- Consumes: `CompletionRule` from Task 1 is **not** needed here. Type-only imports from `@workspace/db/schema`: `Bar`, `Card`, `CardParams`, `Counter`, `JsonLogicRule`, `Lifecycle`, `Readiness`, `Threat`.
- Produces: from `types.ts` — `Tristate`, `PresentedState`, `FaceValue`, `IndicatorPort`, `RequirementPort`, `HandGraphPort`, `EvalContext`, `NodeResult`, `HandState`. From `state-projector.ts` — `project(lifecycle: Lifecycle, readiness: Readiness, threat: Threat): PresentedState`.

- [ ] **Step 1: Write `types.ts`**

This file is types only — it has no runtime behaviour and therefore no test of its own. It is exercised by every later task.

Create `artifacts/api-server/src/domain/types.ts`:

```ts
import type {
  Bar,
  Card,
  CardParams,
  Counter,
  JsonLogicRule,
  Lifecycle,
  Readiness,
  Threat,
} from "@workspace/db/schema";

/** MET | UNMET | UNKNOWN. UNKNOWN is indicator warm-up, not a failed requirement. */
export type Tristate = "MET" | "UNMET" | "UNKNOWN";

/** The ADR's seven labels. Produced only by state-projector.ts. */
export type PresentedState =
  | "Priming"
  | "Playable"
  | "Set"
  | "Live"
  | "Threatened"
  | "Negated"
  | "Resolved";

/**
 * A card's value for one bar. null means no value yet — a study still warming up,
 * or a `manual` card the user has not attested. `string` carries categorical reads
 * such as a Wyckoff phase or a volume-profile shape.
 */
export type FaceValue = number | boolean | string | null;

/** Indicator math. Implemented in the eval layer by a trading-signals adapter. */
export interface IndicatorPort {
  value(card: Card, params: CardParams, window: readonly Bar[]): FaceValue;
}

/** Boolean expression evaluation. Implemented in the eval layer by a json-logic-js adapter. */
export interface RequirementPort {
  apply(rule: JsonLogicRule, data: unknown): Tristate;
}

/** Read-only view of other hands, for chain links and cycle checks. */
export interface HandGraphPort {
  lifecycleOf(handId: number): Lifecycle | undefined;
  prerequisitesOf(handId: number): readonly number[];
}

/** Everything one bar-close evaluation needs. Passed down the whole tree unchanged. */
export interface EvalContext {
  symbol: string;
  timeframe: string;
  barTs: Date;
  window: readonly Bar[];
  indicators: IndicatorPort;
  rules: RequirementPort;
  graph: HandGraphPort;
}

export interface NodeResult {
  nodeId: number;
  state: Tristate;
  satisfied: boolean;
  met: number;
  total: number;
  unknown: number;
  readiness: Readiness;
  firing: Counter[];
  children: NodeResult[];
}

export interface HandState {
  lifecycle: Lifecycle;
  readiness: Readiness;
  met: number;
  total: number;
  unknown: number;
  threat: Threat;
  firing: Counter[];
  presented: PresentedState;
  root: NodeResult;
}
```

- [ ] **Step 2: Write the failing test**

Create `artifacts/api-server/src/domain/state-projector.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { project } from "./state-projector";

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
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm --filter @workspace/api-server run test`
Expected: FAIL — cannot resolve `./state-projector`.

- [ ] **Step 4: Write the implementation**

Create `artifacts/api-server/src/domain/state-projector.ts`:

```ts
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
  }
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS.

- [ ] **Step 6: Typecheck**

Run: `pnpm --filter @workspace/api-server run typecheck`
Expected: exits 0.

- [ ] **Step 7: Commit**

```bash
git add artifacts/api-server/src/domain/types.ts artifacts/api-server/src/domain/state-projector.ts artifacts/api-server/src/domain/state-projector.test.ts
git commit -m "feat(domain): add domain types and StateProjector"
```

---

### Task 3: LifecycleMachine

**Files:**
- Create: `artifacts/api-server/src/domain/lifecycle-machine.ts`
- Test: `artifacts/api-server/src/domain/lifecycle-machine.test.ts`

**Interfaces:**
- Consumes: type-only `Lifecycle`, `Readiness`, `Resolution`, `SnapshotKind` from `@workspace/db/schema`.
- Produces: `LifecycleGuardInput`, `TransitionInput`, `LifecycleTransition`, `canTransition(from, to, guard): boolean`, `transition(input): LifecycleTransition`.

The transition result carries `snapshot: SnapshotKind | null`. The domain does not write snapshots — it reports that one is required, so the caller cannot skip the rule-8 invariant.

- [ ] **Step 1: Write the failing test**

Create `artifacts/api-server/src/domain/lifecycle-machine.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { canTransition, transition } from "./lifecycle-machine";
import type { LifecycleGuardInput } from "./lifecycle-machine";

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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @workspace/api-server run test`
Expected: FAIL — cannot resolve `./lifecycle-machine`.

- [ ] **Step 3: Write the implementation**

Create `artifacts/api-server/src/domain/lifecycle-machine.ts`:

```ts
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
  if (!LEGAL[from].includes(to)) return false;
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
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS.

- [ ] **Step 5: Typecheck**

Run: `pnpm --filter @workspace/api-server run typecheck`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add artifacts/api-server/src/domain/lifecycle-machine.ts artifacts/api-server/src/domain/lifecycle-machine.test.ts
git commit -m "feat(domain): add LifecycleMachine with guards and snapshot signalling"
```

---

### Task 4: ChainResolver

**Files:**
- Create: `artifacts/api-server/src/domain/chain-resolver.ts`
- Test: `artifacts/api-server/src/domain/chain-resolver.test.ts`

**Interfaces:**
- Consumes: `HandGraphPort` and `Tristate` from `./types` (Task 2); type-only `Lifecycle` from `@workspace/db/schema`.
- Produces: `resolveChainLink(prerequisiteHandId: number, requiredState: Lifecycle, graph: HandGraphPort): Tristate` and `assertAcyclic(handId: number, prerequisiteHandId: number, graph: HandGraphPort): void`.

`resolveChainLink` deliberately takes primitives rather than a node object — `hand-node.ts` (Task 5) imports this module, so taking the node type here would create an import cycle.

- [ ] **Step 1: Write the failing test**

Create `artifacts/api-server/src/domain/chain-resolver.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @workspace/api-server run test`
Expected: FAIL — cannot resolve `./chain-resolver`.

- [ ] **Step 3: Write the implementation**

Create `artifacts/api-server/src/domain/chain-resolver.ts`:

```ts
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
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS.

- [ ] **Step 5: Typecheck**

Run: `pnpm --filter @workspace/api-server run typecheck`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add artifacts/api-server/src/domain/chain-resolver.ts artifacts/api-server/src/domain/chain-resolver.test.ts
git commit -m "feat(domain): add ChainResolver with cycle detection"
```

---

### Task 5: Node model, evaluation data, and the composite roll-up

**Files:**
- Create: `artifacts/api-server/src/domain/eval-data.ts`
- Create: `artifacts/api-server/src/domain/hand-node.ts`
- Test: `artifacts/api-server/src/domain/hand-node.test.ts`

**Interfaces:**
- Consumes: `CompletionRule` (Task 1); `EvalContext`, `NodeResult`, `Tristate`, `FaceValue` (Task 2); `resolveChainLink` (Task 4). Type-only `Card`, `CardParams`, `JsonLogicRule`, `Lifecycle` from `@workspace/db/schema`.
- Produces: `requirementData(value: FaceValue, ctx: EvalContext): Record<string, unknown>` from `eval-data.ts`. From `hand-node.ts` — `ComboNodeModel`, `CardPlayNodeModel`, `ChainLinkNodeModel`, `HandNodeModel`, and `evaluateNode(node: HandNodeModel, ctx: EvalContext): NodeResult`.

**Roll-up rules, exactly:**
- A leaf (`CARD_PLAY` or `CHAIN_LINK`) has `total: 1`, `met: 1` iff `MET`, `unknown: 1` iff `UNKNOWN`.
- A `COMBO` counts its **direct children**: `met` = children whose `state` is `MET`, `unknown` = children whose `state` is `UNKNOWN`, `total` = number of children.
- A `COMBO` with **zero children** is `UNMET` and not satisfied. An empty combo is not confluence, and this also stops an empty hand from presenting as Playable.
- `state` for a combo: `MET` if the rule is satisfied on `met`; otherwise `UNKNOWN` if the rule *would* be satisfied on `met + unknown` (warm-up could still flip it); otherwise `UNMET`.
- Children are evaluated in ascending `position` order so results are deterministic.
- `readiness` is `PLAYABLE` iff `satisfied`, else `PRIMING`.
- `firing` is always `[]` here — the counter pass attaches it in Task 7.

- [ ] **Step 1: Write `eval-data.ts`**

Create `artifacts/api-server/src/domain/eval-data.ts`:

```ts
import type { EvalContext, FaceValue } from "./types";

/**
 * The data document handed to JSONLogic. Drizzle returns `numeric` columns as
 * strings, so every OHLCV field is coerced here and nowhere else.
 */
export function requirementData(value: FaceValue, ctx: EvalContext): Record<string, unknown> {
  const last = ctx.window.length > 0 ? ctx.window[ctx.window.length - 1] : undefined;
  return {
    value,
    symbol: ctx.symbol,
    timeframe: ctx.timeframe,
    barTs: ctx.barTs.toISOString(),
    open: last ? Number(last.open) : null,
    high: last ? Number(last.high) : null,
    low: last ? Number(last.low) : null,
    close: last ? Number(last.close) : null,
    volume: last ? Number(last.volume) : null,
  };
}
```

- [ ] **Step 2: Write the failing test**

Create `artifacts/api-server/src/domain/hand-node.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { evaluateNode } from "./hand-node";
import type { CardPlayNodeModel, ComboNodeModel, HandNodeModel } from "./hand-node";
import { allOf, mOfN } from "./completion-rule";
import type { EvalContext, FaceValue, Tristate } from "./types";
import type { Bar, Card } from "@workspace/db/schema";

const bar: Bar = {
  source: "test",
  symbol: "BTC/USD",
  timeframe: "1h",
  ts: new Date("2026-07-26T00:00:00.000Z"),
  open: "100.00000000",
  high: "110.00000000",
  low: "90.00000000",
  close: "105.00000000",
  volume: "1000.00000000",
};

function cardOf(id: number): Card {
  return {
    id,
    deckId: 1,
    key: `card-${id}`,
    name: `Card ${id}`,
    indicator: "RSI",
    category: "indicator",
    valueType: "numeric",
    printedParams: { length: 14 },
    description: null,
    createdAt: new Date("2026-07-26T00:00:00.000Z"),
    updatedAt: new Date("2026-07-26T00:00:00.000Z"),
  };
}

/** values: cardId -> face value. verdicts: cardId -> what the rule engine returns. */
function ctxOf(values: Record<number, FaceValue>, verdicts: Record<number, Tristate> = {}): EvalContext {
  return {
    symbol: "BTC/USD",
    timeframe: "1h",
    barTs: new Date("2026-07-26T00:00:00.000Z"),
    window: [bar],
    indicators: {
      value: (card) => values[card.id] ?? null,
    },
    rules: {
      apply: (rule) => verdicts[(rule as { cardId: number }).cardId] ?? "UNMET",
    },
    graph: {
      lifecycleOf: () => undefined,
      prerequisitesOf: () => [],
    },
  };
}

function play(id: number, cardId: number, position = 0): CardPlayNodeModel {
  return {
    kind: "CARD_PLAY",
    id,
    position,
    card: cardOf(cardId),
    paramsOverride: null,
    requirement: { cardId },
    requirementText: null,
  };
}

function combo(id: number, rule: ComboNodeModel["rule"], children: HandNodeModel[]): ComboNodeModel {
  return { kind: "COMBO", id, position: 0, label: null, comboId: null, rule, children };
}

describe("evaluateNode - CARD_PLAY", () => {
  it("is MET when the rule engine says so", () => {
    const result = evaluateNode(play(10, 1), ctxOf({ 1: 42 }, { 1: "MET" }));
    expect(result).toMatchObject({ nodeId: 10, state: "MET", satisfied: true, met: 1, total: 1, unknown: 0 });
    expect(result.readiness).toBe("PLAYABLE");
    expect(result.firing).toEqual([]);
  });

  it("is UNMET when the rule engine says so", () => {
    const result = evaluateNode(play(10, 1), ctxOf({ 1: 42 }, { 1: "UNMET" }));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 0, total: 1, unknown: 0 });
    expect(result.readiness).toBe("PRIMING");
  });

  it("is UNKNOWN during warm-up and never reaches the rule engine", () => {
    let called = false;
    const ctx = ctxOf({ 1: null });
    ctx.rules = {
      apply: () => {
        called = true;
        return "MET";
      },
    };
    const result = evaluateNode(play(10, 1), ctx);
    expect(result).toMatchObject({ state: "UNKNOWN", satisfied: false, met: 0, total: 1, unknown: 1 });
    expect(called).toBe(false);
  });

  it("prefers paramsOverride over the card's printed params", () => {
    const seen: unknown[] = [];
    const ctx = ctxOf({ 1: 1 }, { 1: "MET" });
    ctx.indicators = {
      value: (_card, params) => {
        seen.push(params);
        return 1;
      },
    };
    const node = { ...play(10, 1), paramsOverride: { length: 21 } };
    evaluateNode(node, ctx);
    expect(seen).toEqual([{ length: 21 }]);
  });
});

describe("evaluateNode - COMBO", () => {
  it("counts direct children and satisfies ALL_OF", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2 }, { 1: "MET", 2: "MET" }));
    expect(result).toMatchObject({ state: "MET", satisfied: true, met: 2, total: 2, unknown: 0 });
    expect(result.children).toHaveLength(2);
  });

  it("reports m/n without satisfying ALL_OF", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2 }, { 1: "MET", 2: "UNMET" }));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 1, total: 2 });
  });

  it("satisfies M_OF_N below full count", () => {
    const node = combo(1, mOfN(2), [play(10, 1), play(11, 2), play(12, 3)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2, 3: 3 }, { 1: "MET", 2: "MET", 3: "UNMET" }));
    expect(result).toMatchObject({ state: "MET", satisfied: true, met: 2, total: 3 });
  });

  it("is UNKNOWN when warm-up could still satisfy the rule", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: null }, { 1: "MET" }));
    expect(result).toMatchObject({ state: "UNKNOWN", satisfied: false, met: 1, unknown: 1, total: 2 });
  });

  it("is UNMET when warm-up cannot rescue the rule", () => {
    const node = combo(1, allOf(), [play(10, 1), play(11, 2), play(12, 3)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2, 3: null }, { 1: "MET", 2: "UNMET" }));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 1, unknown: 1, total: 3 });
  });

  it("treats an empty combo as UNMET, not vacuously satisfied", () => {
    const result = evaluateNode(combo(1, allOf(), []), ctxOf({}));
    expect(result).toMatchObject({ state: "UNMET", satisfied: false, met: 0, total: 0 });
    expect(result.readiness).toBe("PRIMING");
  });

  it("evaluates children in position order", () => {
    const node = combo(1, allOf(), [play(11, 2, 5), play(10, 1, 1)]);
    const result = evaluateNode(node, ctxOf({ 1: 1, 2: 2 }, { 1: "MET", 2: "MET" }));
    expect(result.children.map((c) => c.nodeId)).toEqual([10, 11]);
  });

  it("nests - a combo child rolls up as one unit", () => {
    const inner = combo(2, mOfN(1), [play(10, 1), play(11, 2)]);
    const outer = combo(1, allOf(), [inner, play(12, 3)]);
    const result = evaluateNode(outer, ctxOf({ 1: 1, 2: 2, 3: 3 }, { 1: "MET", 2: "UNMET", 3: "MET" }));
    expect(result).toMatchObject({ state: "MET", satisfied: true, met: 2, total: 2 });
    expect(result.children[0]).toMatchObject({ nodeId: 2, met: 1, total: 2, satisfied: true });
  });
});

describe("evaluateNode - CHAIN_LINK", () => {
  it("is MET when the prerequisite hand is in the required state", () => {
    const ctx = ctxOf({});
    ctx.graph = { lifecycleOf: () => "RESOLVED", prerequisitesOf: () => [] };
    const node: HandNodeModel = {
      kind: "CHAIN_LINK",
      id: 20,
      position: 0,
      prerequisiteHandId: 9,
      requiredState: "RESOLVED",
    };
    expect(evaluateNode(node, ctx)).toMatchObject({ nodeId: 20, state: "MET", met: 1, total: 1 });
  });

  it("is UNKNOWN when the prerequisite hand is not loaded", () => {
    const node: HandNodeModel = {
      kind: "CHAIN_LINK",
      id: 20,
      position: 0,
      prerequisiteHandId: 9,
      requiredState: "RESOLVED",
    };
    expect(evaluateNode(node, ctxOf({}))).toMatchObject({ state: "UNKNOWN", unknown: 1 });
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm --filter @workspace/api-server run test`
Expected: FAIL — cannot resolve `./hand-node`.

- [ ] **Step 4: Write the implementation**

Create `artifacts/api-server/src/domain/hand-node.ts`:

```ts
import type { Card, CardParams, JsonLogicRule, Lifecycle } from "@workspace/db/schema";
import type { CompletionRule } from "./completion-rule";
import type { EvalContext, NodeResult, Tristate } from "./types";
import { resolveChainLink } from "./chain-resolver";
import { requirementData } from "./eval-data";

export interface ComboNodeModel {
  kind: "COMBO";
  id: number;
  position: number;
  label: string | null;
  comboId: number | null;
  rule: CompletionRule;
  children: HandNodeModel[];
}

export interface CardPlayNodeModel {
  kind: "CARD_PLAY";
  id: number;
  position: number;
  card: Card;
  paramsOverride: CardParams | null;
  requirement: JsonLogicRule;
  requirementText: string | null;
}

export interface ChainLinkNodeModel {
  kind: "CHAIN_LINK";
  id: number;
  position: number;
  prerequisiteHandId: number;
  requiredState: Lifecycle;
}

export type HandNodeModel = ComboNodeModel | CardPlayNodeModel | ChainLinkNodeModel;

export function evaluateNode(node: HandNodeModel, ctx: EvalContext): NodeResult {
  switch (node.kind) {
    case "CARD_PLAY":
      return leaf(node.id, evaluateCardPlay(node, ctx));
    case "CHAIN_LINK":
      return leaf(node.id, resolveChainLink(node.prerequisiteHandId, node.requiredState, ctx.graph));
    case "COMBO":
      return evaluateCombo(node, ctx);
  }
}

function evaluateCardPlay(node: CardPlayNodeModel, ctx: EvalContext): Tristate {
  const params = node.paramsOverride ?? node.card.printedParams;
  const value = ctx.indicators.value(node.card, params, ctx.window);
  if (value === null) return "UNKNOWN";
  return ctx.rules.apply(node.requirement, requirementData(value, ctx));
}

function evaluateCombo(node: ComboNodeModel, ctx: EvalContext): NodeResult {
  const ordered = [...node.children].sort((a, b) => a.position - b.position);
  const children = ordered.map((child) => evaluateNode(child, ctx));
  const total = children.length;
  const met = children.filter((c) => c.state === "MET").length;
  const unknown = children.filter((c) => c.state === "UNKNOWN").length;

  // An empty combo is not confluence, so it never satisfies vacuously.
  const satisfied = total > 0 && node.rule.isSatisfied(met, total);
  const state: Tristate = satisfied
    ? "MET"
    : total > 0 && node.rule.isSatisfied(met + unknown, total)
      ? "UNKNOWN"
      : "UNMET";

  return {
    nodeId: node.id,
    state,
    satisfied,
    met,
    total,
    unknown,
    readiness: satisfied ? "PLAYABLE" : "PRIMING",
    firing: [],
    children,
  };
}

function leaf(nodeId: number, state: Tristate): NodeResult {
  const satisfied = state === "MET";
  return {
    nodeId,
    state,
    satisfied,
    met: satisfied ? 1 : 0,
    total: 1,
    unknown: state === "UNKNOWN" ? 1 : 0,
    readiness: satisfied ? "PLAYABLE" : "PRIMING",
    firing: [],
    children: [],
  };
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS.

- [ ] **Step 6: Typecheck**

Run: `pnpm --filter @workspace/api-server run typecheck`
Expected: exits 0.

- [ ] **Step 7: Commit**

```bash
git add artifacts/api-server/src/domain/eval-data.ts artifacts/api-server/src/domain/hand-node.ts artifacts/api-server/src/domain/hand-node.test.ts
git commit -m "feat(domain): add node model and composite roll-up"
```

---

### Task 6: CounterEvaluator

**Files:**
- Create: `artifacts/api-server/src/domain/counter-evaluator.ts`
- Test: `artifacts/api-server/src/domain/counter-evaluator.test.ts`

**Interfaces:**
- Consumes: `EvalContext` (Task 2), `requirementData` (Task 5). Type-only `Card`, `Counter` from `@workspace/db/schema`.
- Produces: `evaluateCounters(counters: readonly Counter[], ctx: EvalContext, cardsById: ReadonlyMap<number, Card>): Counter[]` — returns only the counters that are firing.

**Rules, exactly:**
- A **card-scoped** counter (`cardId !== null`) whose card is not in `cardsById` is skipped — that card is not played in this hand, so the counter is irrelevant to it.
- A card-scoped counter whose card is still warming up (`value === null`) cannot fire.
- A **hand-scoped** counter (`cardId === null`) is evaluated with `value: null` and the bar fields.
- A counter fires when the rule engine returns `MET`. `UNKNOWN` does not fire.

- [ ] **Step 1: Write the failing test**

Create `artifacts/api-server/src/domain/counter-evaluator.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { evaluateCounters } from "./counter-evaluator";
import type { EvalContext, FaceValue, Tristate } from "./types";
import type { Bar, Card, Counter } from "@workspace/db/schema";

const bar: Bar = {
  source: "test",
  symbol: "BTC/USD",
  timeframe: "1h",
  ts: new Date("2026-07-26T00:00:00.000Z"),
  open: "100.00000000",
  high: "110.00000000",
  low: "90.00000000",
  close: "105.00000000",
  volume: "1000.00000000",
};

function cardOf(id: number): Card {
  return {
    id,
    deckId: 1,
    key: `card-${id}`,
    name: `Card ${id}`,
    indicator: "RSI",
    category: "indicator",
    valueType: "numeric",
    printedParams: { length: 14 },
    description: null,
    createdAt: new Date("2026-07-26T00:00:00.000Z"),
    updatedAt: new Date("2026-07-26T00:00:00.000Z"),
  };
}

function counterOf(id: number, cardId: number | null, handId: number | null): Counter {
  return {
    id,
    cardId,
    handId,
    name: `counter-${id}`,
    expression: { counterId: id },
    severity: "warn",
    description: null,
  };
}

function ctxOf(values: Record<number, FaceValue>, verdicts: Record<number, Tristate>): EvalContext {
  return {
    symbol: "BTC/USD",
    timeframe: "1h",
    barTs: new Date("2026-07-26T00:00:00.000Z"),
    window: [bar],
    indicators: { value: (card) => values[card.id] ?? null },
    rules: { apply: (rule) => verdicts[(rule as { counterId: number }).counterId] ?? "UNMET" },
    graph: { lifecycleOf: () => undefined, prerequisitesOf: () => [] },
  };
}

describe("evaluateCounters", () => {
  it("returns a card-scoped counter that fires", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    const firing = evaluateCounters(counters, ctxOf({ 5: 80 }, { 1: "MET" }), cards);
    expect(firing.map((c) => c.id)).toEqual([1]);
  });

  it("omits a card-scoped counter that does not fire", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 5: 80 }, { 1: "UNMET" }), cards)).toEqual([]);
  });

  it("does not fire on UNKNOWN", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 5: 80 }, { 1: "UNKNOWN" }), cards)).toEqual([]);
  });

  it("skips a counter whose card is not played in this hand", () => {
    const counters = [counterOf(1, 99, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 99: 80 }, { 1: "MET" }), cards)).toEqual([]);
  });

  it("cannot fire a card-scoped counter during warm-up", () => {
    const counters = [counterOf(1, 5, null)];
    const cards = new Map([[5, cardOf(5)]]);
    expect(evaluateCounters(counters, ctxOf({ 5: null }, { 1: "MET" }), cards)).toEqual([]);
  });

  it("evaluates a hand-scoped counter with no card - ADR finding B", () => {
    const counters = [counterOf(1, null, 3)];
    const firing = evaluateCounters(counters, ctxOf({}, { 1: "MET" }), new Map());
    expect(firing.map((c) => c.id)).toEqual([1]);
  });

  it("hands the rule engine a null value for a hand-scoped counter", () => {
    const seen: Array<Record<string, unknown>> = [];
    const ctx = ctxOf({}, { 1: "MET" });
    ctx.rules = {
      apply: (_rule, data) => {
        seen.push(data as Record<string, unknown>);
        return "MET";
      },
    };
    evaluateCounters([counterOf(1, null, 3)], ctx, new Map());
    expect(seen[0]).toMatchObject({ value: null, close: 105, symbol: "BTC/USD" });
  });

  it("returns every firing counter, preserving input order", () => {
    const counters = [counterOf(1, null, 3), counterOf(2, null, 3), counterOf(3, null, 3)];
    const firing = evaluateCounters(counters, ctxOf({}, { 1: "MET", 2: "UNMET", 3: "MET" }), new Map());
    expect(firing.map((c) => c.id)).toEqual([1, 3]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @workspace/api-server run test`
Expected: FAIL — cannot resolve `./counter-evaluator`.

- [ ] **Step 3: Write the implementation**

Create `artifacts/api-server/src/domain/counter-evaluator.ts`:

```ts
import type { Card, Counter } from "@workspace/db/schema";
import type { EvalContext } from "./types";
import { requirementData } from "./eval-data";

/** A sibling of the hand evaluator, not a branch inside it — counters are their own pass (rule 5). */
export function evaluateCounters(
  counters: readonly Counter[],
  ctx: EvalContext,
  cardsById: ReadonlyMap<number, Card>,
): Counter[] {
  const firing: Counter[] = [];
  for (const counter of counters) {
    if (counter.cardId === null) {
      if (ctx.rules.apply(counter.expression, requirementData(null, ctx)) === "MET") {
        firing.push(counter);
      }
      continue;
    }
    const card = cardsById.get(counter.cardId);
    if (card === undefined) continue;
    const value = ctx.indicators.value(card, card.printedParams, ctx.window);
    if (value === null) continue;
    if (ctx.rules.apply(counter.expression, requirementData(value, ctx)) === "MET") {
      firing.push(counter);
    }
  }
  return firing;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS.

- [ ] **Step 5: Typecheck**

Run: `pnpm --filter @workspace/api-server run typecheck`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add artifacts/api-server/src/domain/counter-evaluator.ts artifacts/api-server/src/domain/counter-evaluator.test.ts
git commit -m "feat(domain): add CounterEvaluator for card and hand scope"
```

---

### Task 7: HandEvaluator

**Files:**
- Create: `artifacts/api-server/src/domain/hand-evaluator.ts`
- Test: `artifacts/api-server/src/domain/hand-evaluator.test.ts`

**Interfaces:**
- Consumes: `CompletionRule` (Task 1); `EvalContext`, `HandState`, `NodeResult` (Task 2); `project` (Task 2); `HandNodeModel`, `ComboNodeModel`, `evaluateNode` (Task 5); `evaluateCounters` (Task 6). Type-only `Card`, `Counter`, `Lifecycle`, `Threat` from `@workspace/db/schema`.
- Produces: `HandModel` and `evaluateHand(hand: HandModel, ctx: EvalContext): HandState`.

**Composition, exactly:**
- The hand is the outermost combo. Roll up `hand.roots` by synthesising a `ComboNodeModel` with `id: 0` and `hand.rule`. Node id `0` means "the hand itself" and never collides with a `serial` primary key, which starts at 1.
- Collect every `CARD_PLAY` node's card into `cardsById`, and record which node ids play which card.
- Run the counter pass, then attach each firing counter to the nodes that play its card. Hand-scoped counters attach to no node; they appear only on `HandState.firing`.
- `threat` is `THREATENED` when at least one counter fires, else `CLEAR`.
- `presented` comes from `project(hand.lifecycle, readiness, threat)` and nowhere else.

- [ ] **Step 1: Write the failing test**

Create `artifacts/api-server/src/domain/hand-evaluator.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { evaluateHand } from "./hand-evaluator";
import type { HandModel } from "./hand-evaluator";
import type { CardPlayNodeModel } from "./hand-node";
import { allOf, mOfN } from "./completion-rule";
import type { EvalContext, FaceValue, Tristate } from "./types";
import type { Bar, Card, Counter } from "@workspace/db/schema";

const bar: Bar = {
  source: "test",
  symbol: "BTC/USD",
  timeframe: "1h",
  ts: new Date("2026-07-26T00:00:00.000Z"),
  open: "100.00000000",
  high: "110.00000000",
  low: "90.00000000",
  close: "105.00000000",
  volume: "1000.00000000",
};

function cardOf(id: number): Card {
  return {
    id,
    deckId: 1,
    key: `card-${id}`,
    name: `Card ${id}`,
    indicator: "RSI",
    category: "indicator",
    valueType: "numeric",
    printedParams: { length: 14 },
    description: null,
    createdAt: new Date("2026-07-26T00:00:00.000Z"),
    updatedAt: new Date("2026-07-26T00:00:00.000Z"),
  };
}

function counterOf(id: number, cardId: number | null): Counter {
  return {
    id,
    cardId,
    handId: cardId === null ? 1 : null,
    name: `counter-${id}`,
    expression: { counterId: id },
    severity: "warn",
    description: null,
  };
}

function play(id: number, cardId: number): CardPlayNodeModel {
  return {
    kind: "CARD_PLAY",
    id,
    position: id,
    card: cardOf(cardId),
    paramsOverride: null,
    requirement: { cardId },
    requirementText: null,
  };
}

/** Requirements key off `cardId`, counters key off `counterId`, so one fake serves both passes. */
function ctxOf(values: Record<number, FaceValue>, verdicts: Record<string, Tristate>): EvalContext {
  return {
    symbol: "BTC/USD",
    timeframe: "1h",
    barTs: new Date("2026-07-26T00:00:00.000Z"),
    window: [bar],
    indicators: { value: (card) => values[card.id] ?? null },
    rules: {
      apply: (rule) => {
        const r = rule as { cardId?: number; counterId?: number };
        if (r.counterId !== undefined) return verdicts[`counter:${r.counterId}`] ?? "UNMET";
        return verdicts[`card:${r.cardId}`] ?? "UNMET";
      },
    },
    graph: { lifecycleOf: () => undefined, prerequisitesOf: () => [] },
  };
}

function handOf(over: Partial<HandModel> = {}): HandModel {
  return {
    id: 1,
    lifecycle: "UNARMED",
    rule: allOf(),
    roots: [play(1, 10), play(2, 11)],
    counters: [],
    ...over,
  };
}

describe("evaluateHand", () => {
  it("presents Playable when the root rule is satisfied", () => {
    const state = evaluateHand(
      handOf(),
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET" }),
    );
    expect(state.readiness).toBe("PLAYABLE");
    expect(state.presented).toBe("Playable");
    expect(state).toMatchObject({ met: 2, total: 2, unknown: 0, threat: "CLEAR" });
  });

  it("presents Priming with an m/n count", () => {
    const state = evaluateHand(
      handOf(),
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "UNMET" }),
    );
    expect(state.presented).toBe("Priming");
    expect(state).toMatchObject({ met: 1, total: 2 });
  });

  it("counts warm-up separately from failure", () => {
    const state = evaluateHand(handOf(), ctxOf({ 10: 1, 11: null }, { "card:10": "MET" }));
    expect(state).toMatchObject({ met: 1, total: 2, unknown: 1 });
    expect(state.presented).toBe("Priming");
  });

  it("honours an M_OF_N root rule", () => {
    const hand = handOf({ rule: mOfN(1) });
    const state = evaluateHand(hand, ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "UNMET" }));
    expect(state.presented).toBe("Playable");
  });

  it("is Playable and Threatened at once - rule 5", () => {
    const hand = handOf({ counters: [counterOf(7, 10)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:7": "MET" }),
    );
    expect(state.presented).toBe("Playable");
    expect(state.threat).toBe("THREATENED");
    expect(state.firing.map((c) => c.id)).toEqual([7]);
  });

  it("labels a LIVE hand Threatened when a counter fires", () => {
    const hand = handOf({ lifecycle: "LIVE", counters: [counterOf(7, 10)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:7": "MET" }),
    );
    expect(state.presented).toBe("Threatened");
  });

  it("attaches a firing card-scoped counter to the node that plays the card", () => {
    const hand = handOf({ counters: [counterOf(7, 10)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:7": "MET" }),
    );
    const nodes = state.root.children;
    expect(nodes.find((n) => n.nodeId === 1)?.firing.map((c) => c.id)).toEqual([7]);
    expect(nodes.find((n) => n.nodeId === 2)?.firing).toEqual([]);
  });

  it("keeps a hand-scoped counter off every node but on the hand", () => {
    const hand = handOf({ counters: [counterOf(8, null)] });
    const state = evaluateHand(
      hand,
      ctxOf({ 10: 1, 11: 2 }, { "card:10": "MET", "card:11": "MET", "counter:8": "MET" }),
    );
    expect(state.firing.map((c) => c.id)).toEqual([8]);
    expect(state.root.children.every((n) => n.firing.length === 0)).toBe(true);
    expect(state.root.firing).toEqual([]);
  });

  it("gives the synthesised root node id 0", () => {
    const state = evaluateHand(handOf(), ctxOf({ 10: 1, 11: 2 }, {}));
    expect(state.root.nodeId).toBe(0);
  });

  it("is Priming, not Playable, when the hand has no roots", () => {
    const state = evaluateHand(handOf({ roots: [] }), ctxOf({}, {}));
    expect(state.presented).toBe("Priming");
    expect(state).toMatchObject({ met: 0, total: 0 });
  });

  it("carries lifecycle through untouched", () => {
    const state = evaluateHand(handOf({ lifecycle: "NEGATED" }), ctxOf({ 10: 1, 11: 2 }, {}));
    expect(state.lifecycle).toBe("NEGATED");
    expect(state.presented).toBe("Negated");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @workspace/api-server run test`
Expected: FAIL — cannot resolve `./hand-evaluator`.

- [ ] **Step 3: Write the implementation**

Create `artifacts/api-server/src/domain/hand-evaluator.ts`:

```ts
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

  const firing = evaluateCounters(hand.counters, ctx, cardsById);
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
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS.

- [ ] **Step 5: Run the whole suite and typecheck**

Run: `pnpm --filter @workspace/api-server run test`
Expected: PASS, all seven test files.

Run: `pnpm run typecheck`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add artifacts/api-server/src/domain/hand-evaluator.ts artifacts/api-server/src/domain/hand-evaluator.test.ts
git commit -m "feat(domain): add HandEvaluator tying roll-up, counters, and projection together"
```

---

## Out of scope for this plan

These are DESIGN-001 §9 items that belong to the next two plans, not this one:

- **Eval + market data plan:** `eval/indicator-service.ts` (wraps `trading-signals` 8.0.0), `eval/requirement-evaluator.ts` (wraps `json-logic-js` 2.0.5), `eval/evaluation-runner.ts` (`onBarClose`, edge-triggered SIGNAL), `ports/market-data.ts` + `adapters/ccxt.ts` (`ccxt` 4.5.68).
- **HTTP surface plan:** `routes/decks.ts`, `cards.ts`, `combos.ts`, `hands.ts`; `lib/api-spec/openapi.yaml` plus codegen.
- **Migration SQL:** `drizzle-kit generate`, plus the three §3 constraints that cannot come from the schema file — `REVOKE UPDATE, DELETE ON hand_snapshots`, the chain-cycle check (uses `assertAcyclic` from Task 4), and `threshold <= child count` (uses `CompletionRule.validate` from Task 1).
- **ADR-001 amendments** for findings A and B, both approved but not yet written into the ADR.
