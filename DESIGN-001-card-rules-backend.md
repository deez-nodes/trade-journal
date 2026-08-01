# DESIGN-001: Card rules framework — backend model

**Status:** Draft
**Date:** 2026-07-26
**Implements:** ADR-001 action item 5 ("Draw the class diagram against this vocabulary before any code")
**Stack:** Express 5 · Drizzle · PostgreSQL (per `ARCHITECTURE.md`)

**Decided:** a requirement is met the way a TradingView buy arrow appears — computed from indicator series on bar
close, not hand-ticked. Confluence across cards is what makes a hand Playable.

---

## 1. Reference architecture — TradingView / Pine Script

A card is a study. A requirement is a condition on that study. A combo is confluence. Playable is the arrow.

| TradingView | ADR | here |
|---|---|---|
| Chart bars | — | `bars` (OHLCV) |
| Study / indicator | Card | `cards` + `trading-signals` |
| Study inputs (RSI length 14) | Printed value | `cards.printed_params` |
| `ta.rsi(close,14) < 30` | Requirement | `hand_nodes.requirement` (JSONLogic) |
| Confluence score ≥ 3 | Completion rule M-of-N | `completion_rule` + `threshold` |
| `plotshape` buy arrow | Priming → **Playable** | readiness edge |
| Alert "once per bar close" | signal event | `hand_events` kind=`SIGNAL` |

Pine puts the whole thing in one script. Here it splits at one line: **the tree is countable structure, the leaf is
a predicate.** A combo must report "1/2" and drill down (rule 3), so structure stays rows. What makes a single leaf
true is opaque to the count, so it stays one JSONLogic document.

### Off the shelf vs. written here

| Concern | Package | verified |
|---|---|---|
| Indicator math (RSI, EMA, cross, ATR…) | `trading-signals` | 8.0.0, published 2026-07-24, TS-native |
| Boolean expression, JSON-serializable | `json-logic-js` + `@types/json-logic-js` | 2.0.5 / 2.0.8 |
| Market data adapter | `ccxt` 4.5.68 (crypto) or `yahoo-finance2` 4.0.0 (equities) | both current — **open decision, §6** |

`technicalindicators` was the other indicator candidate — last published 2023-07-12. Prefer `trading-signals`.

The TradingView widget already in `trading-view-chart.tsx` is a display embed with no data API. It cannot feed
evaluation; a separate OHLCV provider is required.

Written here, in full — six pieces, none of them a framework:

1. Roll-up traversal: recursive CTE + fold over `NodeResult`
2. `CompletionRule` — `ALL_OF` / `M_OF_N`, one predicate over `(met, total)`
3. `StateProjector` — lookup table, three axes → the ADR's seven labels
4. `LifecycleMachine` — transition table + guards
5. `SnapshotService` — freeze the evaluated tree to jsonb
6. Provider adapter behind `MarketDataPort`

No expression language. No rules engine. No indicator math.

---

## 2. The one structural decision

The ADR presents seven states as one enum. They are not, and rule 5 proves it:

> A hand can be Playable and Threatened at once.

One field cannot hold both. Three axes, three different authorities:

| Axis | Values | Authority | Storage |
|---|---|---|---|
| **Lifecycle** | `UNARMED` `SET` `LIVE` `NEGATED` `RESOLVED` | user action / fill | stored on `hands` |
| **Readiness** | `PRIMING(m/n)` `PLAYABLE` | roll-up of requirements (rules 3, 6) | computed on bar close; cached |
| **Threat** | `CLEAR` `THREATENED` | counters, evaluated independently (rule 5) | computed on bar close; cached |

| lifecycle | readiness | threat | presented |
|---|---|---|---|
| `UNARMED` | `PRIMING` | any | **Priming** `m/n` |
| `UNARMED` | `PLAYABLE` | any | **Playable** ← the arrow |
| `SET` | — | any | **Set** |
| `LIVE` | — | `CLEAR` | **Live** |
| `LIVE` | — | `THREATENED` | **Threatened** |
| `NEGATED` | — | — | **Negated** |
| `RESOLVED` | — | — | **Resolved** |

Threat rides as a badge on every row, and becomes the *label* only while `LIVE`. That is how a hand is Playable and
Threatened at once, and it satisfies rule 6 — readiness and threat are pure functions, nothing writes downward.

---

## 3. Entity–relationship

```mermaid
erDiagram
    DECKS ||--o{ CARDS : "defines once"
    DECKS ||--o{ COMBOS : "defines once"
    DECKS ||--o{ HANDS : "draws from"

    CARDS ||--o{ COUNTERS : "warns via"
    CARDS ||--o{ COMBO_MEMBERS : "member of"
    CARDS ||--o{ HAND_NODES : "played as"

    COMBOS ||--o{ COMBO_MEMBERS : "contains"
    COMBOS ||--o{ HAND_NODES : "instantiated as"

    HANDS ||--o{ HAND_NODES : "root of"
    HANDS ||--o{ HAND_EVENTS : "logs"
    HANDS ||--o{ HAND_SNAPSHOTS : "freezes"
    HANDS ||--o{ HAND_NODES : "prerequisite of (chain)"
    HANDS ||--o{ COUNTERS : "hand-scoped (proposed)"
    HANDS |o--o| TRADES : "executes as"

    HAND_NODES ||--o{ HAND_NODES : "parent of"
    BARS }o--|| HANDS : "evaluated on close of"

    DECKS {
        serial id PK
        text name
        text owner_id "null until auth exists"
        timestamptz created_at
        timestamptz updated_at
    }

    CARDS {
        serial id PK
        int deck_id FK
        text key "stable slug, unique per deck"
        text name "RSI, EMA cross, CPI"
        text indicator "trading-signals class name"
        text category "indicator|derivative|macro|price"
        text value_type "numeric|boolean"
        jsonb printed_params "study inputs: length 14, fast 50 slow 200"
        text description
        timestamptz created_at
        timestamptz updated_at
    }

    COUNTERS {
        serial id PK
        int card_id FK "XOR hand_id"
        int hand_id FK "XOR card_id - proposed, see 5B"
        text name
        jsonb expression "JSONLogic"
        text severity "info|warn|critical"
        text description
    }

    COMBOS {
        serial id PK
        int deck_id FK
        text name "golden cross"
        text description
        text default_completion_rule "ALL_OF|M_OF_N"
        int default_threshold "not null iff M_OF_N"
        timestamptz created_at
        timestamptz updated_at
    }

    COMBO_MEMBERS {
        serial id PK
        int combo_id FK
        int card_id FK
        int position
        jsonb default_requirement "printed line, overridable at play"
    }

    HANDS {
        serial id PK
        int deck_id FK
        text name "sneaky snake post earnings"
        text symbol
        text timeframe "evaluation interval"
        text direction "long|short"
        text lifecycle "UNARMED|SET|LIVE|NEGATED|RESOLVED"
        text completion_rule "ALL_OF|M_OF_N over root children"
        int threshold
        text resolution "target|stop|negated|manual|expired"
        int trade_id FK "null until Live"
        text cached_readiness "cache - evaluator is source of truth"
        int cached_met
        int cached_total
        int cached_unknown
        text cached_threat
        timestamptz evaluated_at "bar close that produced the cache"
        timestamptz set_at
        timestamptz resolved_at
        text thesis
        timestamptz created_at
        timestamptz updated_at
    }

    HAND_NODES {
        serial id PK
        int hand_id FK
        int parent_id FK "null at root, same hand enforced"
        int position
        text node_type "COMBO|CARD_PLAY|CHAIN_LINK"
        int combo_id FK "COMBO only, null means ad-hoc group"
        text label "COMBO only"
        text completion_rule "COMBO only"
        int threshold "COMBO only, not null iff M_OF_N"
        int card_id FK "CARD_PLAY only"
        jsonb params_override "CARD_PLAY only, null means printed"
        jsonb requirement "CARD_PLAY only, JSONLogic, binds at play time"
        text requirement_text "human line shown on the card"
        int prerequisite_hand_id FK "CHAIN_LINK only"
        text required_state "CHAIN_LINK only"
    }

    BARS {
        text source PK
        text symbol PK
        text timeframe PK
        timestamptz ts PK
        numeric open
        numeric high
        numeric low
        numeric close
        numeric volume
    }

    HAND_SNAPSHOTS {
        serial id PK
        int hand_id FK
        text kind "SET|RESOLVED"
        jsonb payload "frozen tree - append only, never updated"
        timestamptz bar_ts
        timestamptz taken_at
    }

    HAND_EVENTS {
        serial id PK
        int hand_id FK
        text kind "LIFECYCLE|SIGNAL|COUNTER"
        text from_lifecycle
        text to_lifecycle
        text reason
        text actor
        timestamptz bar_ts "which close fired it"
        timestamptz at
    }

    TRADES {
        serial id PK
        text symbol
        text direction
        numeric pnl
        text outcome
    }
```

### Why these shapes

- **`hand_nodes` is one self-referencing table.** Rule 3 (every node expandable) and rule 7 (a chain link is a
  requirement like any other) both want uniform traversal. Adjacency list + `position` gives nesting and ordered
  roll-up in one recursive CTE.
- **Requirement is a JSONLogic column on the leaf**, not a table and not a DSL. Rule 2 puts it on the play, strictly
  1:1 with a `CARD_PLAY` node. JSONLogic is a published spec with a reference implementation — serializable to
  `jsonb`, evaluable in the client for preview, no parser to write.
- **No `indicator_values` table.** TradingView recomputes studies from bars; so do we. `trading-signals` folds a bar
  window into a value on demand. Storing derived series would be a cache with an invalidation problem attached to it.
- **`bars` is stored**, though, and that is deliberate: rule 8's "re-testing swaps the analysis, never the record"
  only holds if the inputs are reproducible. Standard OHLCV, composite PK, one row per close.
- **`cards.printed_params` / `hand_nodes.params_override`** — study inputs and a per-play override. "A hand may
  override with a modified copy" reads as instance params, not a second deck row; copying the card breaks rule 1.
- **Counters hang off the card** per ADR card anatomy ("the card's *own* warning factors"), explicitly contrasted
  with requirements which "live on the play". Same JSONLogic shape, separate evaluation pass (rule 5). See §5B.
- **Snapshots are frozen jsonb.** A normalised snapshot mutates when a card definition is edited later; rule 8 forbids
  exactly that.
- **`hands.completion_rule`** — rule 4 says every combo declares one, and the hand is the outermost combo. Without it
  the root roll-up is undefined.
- **Signals reuse `hand_events`** rather than getting a table. An alert firing is a log line, same as a lifecycle
  transition — one timeline per hand, one query to render it.

### Constraints and indexes

| | |
|---|---|
| `cards` | `UNIQUE (deck_id, key)` |
| `hand_nodes` | `UNIQUE (hand_id, id)`, then `FK (hand_id, parent_id) → hand_nodes(hand_id, id)` — a composite FK is what keeps a node's parent inside its own hand |
| `hand_nodes` | `CHECK` discriminant: exactly the columns for `node_type` non-null |
| `hand_nodes`, `combos` | `CHECK ((completion_rule = 'M_OF_N') = (threshold IS NOT NULL))` |
| `counters` | `CHECK (num_nonnulls(card_id, hand_id) = 1)` |
| `hand_snapshots` | `REVOKE UPDATE, DELETE` — or a `BEFORE UPDATE` trigger that raises. Rule 8 is a hard invariant; enforce it in the DB |
| chain cycles | not expressible in SQL — recursive-CTE reachability check in `ChainResolver` before insert |
| `threshold ≤ child count` | not expressible in SQL — `CompletionRule.validate()` |
| idx | `hand_nodes (hand_id, parent_id, position)` |
| idx | `bars (symbol, timeframe, ts DESC)` — the indicator warm-up window scan |
| idx | `hands (symbol, timeframe) WHERE lifecycle IN ('UNARMED','SET','LIVE')` — which hands a bar close must re-evaluate |
| idx | partial `hands (cached_readiness) WHERE lifecycle = 'UNARMED'` — the "what's playable right now" query |

`serial` PKs to match `trades` / `strategies`. Stable cross-deck identity rides on `cards.key`, not the integer.

---

## 4. Class diagram — domain layer

```mermaid
classDiagram
    direction LR

    class Deck {
        +int id
        +string name
        +cardByKey(string key) Card
    }
    class Card {
        +int id
        +string key
        +string name
        +string indicator
        +Params printedParams
        +Counter[] counters
        +resolveParams(Params override) Params
    }
    class Counter {
        +int id
        +string name
        +Severity severity
        +object expression
        +isFiring(EvalContext ctx) bool
    }
    class Combo {
        +int id
        +string name
        +CompletionRule defaultRule
        +ComboMember[] members
        +instantiate(Hand hand) ComboNode
    }
    class ComboMember {
        +Card card
        +int position
        +object defaultRequirement
    }

    Deck "1" o-- "*" Card
    Deck "1" o-- "*" Combo
    Deck "1" o-- "*" Hand
    Card "1" o-- "*" Counter
    Combo "1" *-- "*" ComboMember
    ComboMember --> Card : by id

    class Hand {
        +int id
        +string symbol
        +string timeframe
        +Direction direction
        +Lifecycle lifecycle
        +CompletionRule rule
        +HandNode[] roots
        +int tradeId
    }
    class HandNode {
        <<abstract>>
        +int id
        +int position
        +string label
        +evaluate(EvalContext ctx)* NodeResult
        +children() HandNode[]
    }
    class ComboNode {
        +Combo source
        +CompletionRule rule
        +HandNode[] children
        +evaluate(EvalContext ctx) NodeResult
    }
    class CardPlayNode {
        +Card card
        +Params paramsOverride
        +object requirement
        +string requirementText
        +evaluate(EvalContext ctx) NodeResult
    }
    class ChainLinkNode {
        +int prerequisiteHandId
        +Lifecycle requiredState
        +evaluate(EvalContext ctx) NodeResult
    }

    Hand "1" *-- "*" HandNode
    HandNode <|-- ComboNode
    HandNode <|-- CardPlayNode
    HandNode <|-- ChainLinkNode
    ComboNode "1" o-- "*" HandNode : composite
    ComboNode ..> Combo : instantiated from
    CardPlayNode ..> Card : by id
    ChainLinkNode ..> Hand : prerequisite

    class CompletionRule {
        <<interface>>
        +isSatisfied(int met, int total) bool
        +describe() string
        +validate(int childCount) void
    }
    class AllOf
    class MOfN {
        +int threshold
    }
    CompletionRule <|.. AllOf
    CompletionRule <|.. MOfN
    ComboNode --> CompletionRule
    Hand --> CompletionRule

    class NodeResult {
        +int nodeId
        +bool satisfied
        +int met
        +int total
        +int unknown
        +Readiness readiness
        +Counter[] firing
        +NodeResult[] children
    }
    class HandState {
        +Lifecycle lifecycle
        +Readiness readiness
        +int met
        +int total
        +Threat threat
        +Counter[] firing
        +PresentedState presented
    }
    HandNode ..> NodeResult : produces

    class HandEvaluator {
        +evaluate(Hand h, EvalContext ctx) HandState
        -rollUp(HandNode n, EvalContext ctx) NodeResult
    }
    class CounterEvaluator {
        +evaluate(Hand h, EvalContext ctx) Counter[]
    }
    class StateProjector {
        +project(Lifecycle l, Readiness r, Threat t) PresentedState
    }
    class LifecycleMachine {
        +canTransition(Lifecycle from, Lifecycle to, HandState s) bool
        +transition(Hand h, Lifecycle to, string reason) HandEvent
    }
    class ChainResolver {
        +resolve(ChainLinkNode n) Tristate
        +assertAcyclic(Hand h, int prerequisiteId) void
    }
    class SnapshotService {
        +capture(Hand h, SnapshotKind kind) HandSnapshot
    }
    class EvaluationRunner {
        +onBarClose(string symbol, string tf, Date ts) void
    }

    HandEvaluator ..> NodeResult
    HandEvaluator ..> CounterEvaluator
    HandEvaluator ..> StateProjector
    HandEvaluator ..> HandState
    HandEvaluator ..> ChainResolver
    LifecycleMachine ..> SnapshotService : on SET and RESOLVED
    LifecycleMachine ..> HandState : guards
    EvaluationRunner ..> HandEvaluator
    EvaluationRunner ..> LifecycleMachine : SIGNAL on readiness edge

    class IndicatorService {
        +value(Card c, Params p, Bar[] window) FaceValue
        -series(string indicator, Params p) Indicator
    }
    class RequirementEvaluator {
        +apply(object rule, object data) Tristate
    }
    class MarketDataPort {
        <<interface>>
        +bars(string symbol, string tf, int limit) Bar[]
        +subscribe(string symbol, string tf) void
    }
    class CcxtAdapter
    class BarRepository
    MarketDataPort <|.. CcxtAdapter
    MarketDataPort <|.. BarRepository

    class EvalContext {
        +string symbol
        +string timeframe
        +Date barTs
        +Bar[] window
        +IndicatorService indicators
        +RequirementEvaluator rules
    }
    EvalContext --> IndicatorService
    EvalContext --> RequirementEvaluator
    EvalContext --> MarketDataPort
    CardPlayNode ..> EvalContext
    Counter ..> EvalContext

    class HandSnapshot {
        +SnapshotKind kind
        +Date takenAt
        +object payload
    }
    class HandEvent {
        +EventKind kind
        +Lifecycle from
        +Lifecycle to
        +string reason
        +Date barTs
    }
    Hand "1" o-- "*" HandSnapshot
    Hand "1" o-- "*" HandEvent
```

`IndicatorService` wraps `trading-signals`; `RequirementEvaluator` wraps `json-logic-js`. Both are adapters, not
implementations — the point is that neither piece of math nor parsing lives in this repo.

Notes on shape:

- **Composite over `HandNode`** is the direct encoding of rule 3. `evaluate()` returns a `NodeResult` carrying its
  own `children[]`, so "expandable to the cards beneath it" is a property of the result, not a second query.
- **`CompletionRule` is an object, not an enum + `if`.** It is the only thing turning a count into Priming vs
  Playable (rule 4), and it needs `validate(childCount)` so `M_OF_N(5)` over 3 children fails at write time.
- **`Tristate` = `MET | UNMET | UNKNOWN`.** Indicator warm-up means the first N bars have no value; that is not a
  failed requirement. `NodeResult.unknown` keeps them separable so the UI can say "2/3, one card has no data".
- **`CounterEvaluator` is a sibling of `HandEvaluator`, not a branch inside it** — rule 5, evaluated independently.
- **`StateProjector` is the only place the seven ADR labels appear.** Everything upstream works in three axes.
- **`SnapshotService` is called by `LifecycleMachine`, not by routes** — rule 8 binds snapshots to the SET and
  RESOLVED transitions, so binding them to the transition makes the invariant unskippable.
- **`EvaluationRunner.onBarClose` is the whole scheduler.** TradingView's "once per bar close" semantics: evaluate,
  diff readiness against `cached_readiness`, and on a `PRIMING → PLAYABLE` edge write a `SIGNAL` event. Edge-triggered,
  not level-triggered — otherwise the arrow fires every bar it stays true.

---

## 5. Lifecycle state machine

```mermaid
stateDiagram-v2
    direction LR
    [*] --> UNARMED : hand created

    state UNARMED {
        direction LR
        [*] --> Priming
        Priming --> Playable : roll-up satisfies completion rule
        Playable --> Priming : a requirement stops holding
    }

    UNARMED --> SET : arm — guard readiness = PLAYABLE
    SET --> LIVE : trigger fires / order filled
    SET --> UNARMED : disarm (order pulled, thesis intact)
    SET --> NEGATED : invalidated before fill
    LIVE --> NEGATED : invalidated - exit
    LIVE --> RESOLVED : closed and logged
    NEGATED --> RESOLVED : exit logged
    RESOLVED --> [*]

    note right of SET
        snapshot(SET) on entry - rule 8
    end note
    note right of RESOLVED
        snapshot(RESOLVED) on entry - rule 8
        resolution: target | stop | negated | manual | expired
    end note
```

`Priming → Playable` is the arrow. That edge is what raises a `SIGNAL` event and a notification; the rest of the
diagram is user action.

Threat is deliberately absent — it is an orthogonal label valid in every lifecycle state, and becomes the presented
word **Threatened** only while `LIVE`. That is §2.

Guards:

- `UNARMED → SET` requires `readiness = PLAYABLE`. Overridable with explicit `force` + `reason` recorded on the
  `HandEvent`, because discretion is real and silently blocking it gets the guard deleted instead.
- `→ LIVE` requires `trade_id`. Live means "in the trade"; a Live hand with no trade row is a bug.
- Any `→ RESOLVED` requires non-null `resolution`.

---

## 6. Open decision — market data source

`bars` needs a producer, and the TradingView embed cannot be it. Both candidates verified current:

| | fits | note |
|---|---|---|
| `ccxt` 4.5.68 | crypto | matches the sibling `coinbase-tradeslayer` repo; unified OHLCV across exchanges, no key for public candles |
| `yahoo-finance2` 4.0.0 | equities | free, unofficial, no key; rate-limited and can break without notice |

Both sit behind `MarketDataPort`, so this is reversible and does not block the schema. Pick by asset class — if the
journal is crypto-first, `ccxt`.

---

## 7. Findings against ADR-001

Three things the vocabulary does not answer. Flagged, not silently resolved.

**A. Rule 5 contradicts the definition of Threatened.**
The state table says Threatened is "**Live**, but counters are firing". Rule 5 says a hand can be **Playable** and
Threatened at once. Both cannot be one enum value. The three-axis split in §2 resolves it without changing the
user-facing vocabulary — but amend the ADR so the next reader doesn't re-derive it. *Suggested edit:* make threat a
badge in the states table, not a row.

**B. Counters have no home for strategy-scoped invalidators.**
Counters are card-scoped. The existing `strategies.invalidators` are strategy-scoped — "SPY drops 2%", "news event
mid-trade" — and often reference no played card. Either force every invalidator to attribute to a card (clean,
distorts real invalidators), or allow counters at both card and hand scope. Recommend the latter: same JSONLogic
shape, same evaluator, one nullable column, modelled above as `counters.hand_id` and marked *proposed*. Needs an ADR
amendment either way.

**C. `Negated → Resolved` is undefined.**
"Negated: Invalidated. Exit." / "Resolved: Closed and logged." Unclear whether a negated hand terminates at Negated
or continues once logged. Modelled as allowed, with `hands.resolution` carrying the *reason* — so Resolved is the
single terminal state and "why" is a column, not a state. Confirm or reject.

The ADR's own "Revisit" item (collapsing Set and Live) is cheap here: a `StateProjector` lookup change plus one
lifecycle edge, no schema change.

---

## 8. Migration from `strategies`

Current rows carry three `jsonb` string arrays. Mapping is not mechanical:

| current | maps to | mechanical? |
|---|---|---|
| `indicators[]` | `cards` rows in the deck | no — free text, needs dedupe, a `key`, and a `trading-signals` indicator name |
| `execution[]` | `hand_nodes` `CARD_PLAY.requirement_text` under a root combo | no — each line must be attributed to a card and given a JSONLogic rule |
| `invalidators[]` | `counters` — see finding B | no — needs the scope decision first |
| `name` / `description` | `hands.name` / `hands.thesis` | yes |

Land the new tables alongside, backfill by hand (the deck is small and the text is the user's own), then drop.
A scripted migration produces one throwaway card per string and destroys the reuse rule 1 exists to create.

Legacy `trades.setup` / `trades.indicators` free text is superseded by `hands.trade_id` + the SET snapshot. Leave
them on existing rows; stop writing them once hands ship.

---

## 9. File plan

```
lib/db/src/schema/decks.ts      decksTable
lib/db/src/schema/cards.ts      cardsTable, countersTable
lib/db/src/schema/combos.ts     combosTable, comboMembersTable
lib/db/src/schema/hands.ts      handsTable, handNodesTable, handEventsTable, handSnapshotsTable
lib/db/src/schema/bars.ts       barsTable
lib/db/src/schema/index.ts      + re-exports

artifacts/api-server/src/domain/completion-rule.ts
artifacts/api-server/src/domain/hand-node.ts          composite + NodeResult
artifacts/api-server/src/domain/hand-evaluator.ts
artifacts/api-server/src/domain/counter-evaluator.ts
artifacts/api-server/src/domain/state-projector.ts
artifacts/api-server/src/domain/lifecycle-machine.ts
artifacts/api-server/src/domain/chain-resolver.ts
artifacts/api-server/src/eval/indicator-service.ts    wraps trading-signals
artifacts/api-server/src/eval/requirement-evaluator.ts wraps json-logic-js
artifacts/api-server/src/eval/evaluation-runner.ts    onBarClose
artifacts/api-server/src/ports/market-data.ts         + adapters/ccxt.ts
artifacts/api-server/src/routes/decks.ts  cards.ts  combos.ts  hands.ts

lib/api-spec/openapi.yaml       + /decks /cards /combos /hands, then
                                pnpm --filter @workspace/api-spec run codegen
```

Domain layer stays pure — no Drizzle, no Express. Repositories translate rows at the route boundary, matching the
existing `trade-serializer.ts` convention.
