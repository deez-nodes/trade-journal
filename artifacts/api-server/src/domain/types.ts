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
