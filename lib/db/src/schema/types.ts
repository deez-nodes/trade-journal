// Shared unions and jsonb payload shapes for the card rules framework.
// See DESIGN-001-card-rules-backend.md.

/** Position on the board. User/fill driven — never written by the evaluator. */
export type Lifecycle = "UNARMED" | "SET" | "LIVE" | "NEGATED" | "RESOLVED";

/** Roll-up of requirements. Computed on bar close, cached on the hand. */
export type Readiness = "PRIMING" | "PLAYABLE";

/** Counter pass. Evaluated independently of requirements (ADR rule 5). */
export type Threat = "CLEAR" | "THREATENED";

export type CompletionRuleKind = "ALL_OF" | "M_OF_N";

export type Resolution = "target" | "stop" | "negated" | "manual" | "expired";

export type NodeType = "COMBO" | "CARD_PLAY" | "CHAIN_LINK";

/** `manual` cards are user-attested rather than computed from bars — the pre-trade checklist. */
export type CardCategory = "indicator" | "derivative" | "macro" | "price" | "manual";

/** `categorical` covers Wyckoff phase, volume-profile shape, market regime. */
export type ValueType = "numeric" | "boolean" | "categorical";

export type Severity = "info" | "warn" | "critical";

export type SnapshotKind = "SET" | "RESOLVED";

export type EventKind = "LIFECYCLE" | "SIGNAL" | "COUNTER";

export type Direction = "long" | "short";

/**
 * Study inputs, mirroring a TradingView indicator's settings panel.
 * Keys are indicator-specific: `{ length: 14 }`, `{ fast: 50, slow: 200 }`.
 */
export type CardParams = Record<string, number | string | boolean>;

/**
 * A JSONLogic rule, evaluated by json-logic-js. Deliberately opaque here —
 * the leaf predicate is not something the roll-up counts into.
 */
export type JsonLogicRule = Record<string, unknown>;
