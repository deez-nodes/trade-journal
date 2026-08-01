# ADR-001: Card rules framework

**Status:** Proposed
**Date:** 2026-07-26
**Scope:** Vocabulary + state rules only. Framework-agnostic — no language, no library, no UI. Binds equally to a C# backend, a React view, or a Python script.

## Context

The base unit was called `StrategyItem`. That names the atom by its container. RSI, velocity, acceleration, force, EMAs, and economic constants all hold value with or without a strategy referencing them.

Existing strategy cards already use CONTEXT / CONFIRM / ENTRY / MANAGE / LOG, checkbox lists, cross-card reference tags, and invalidator sections. The vocabulary below formalizes what those cards already do.

Poker naming was the first pass. It broke on one word: **draw**. In a TCG, "draw" means pulling a card from the deck — the opposite of what it was being used for. Replaced.

## Decision

Adopt TCG naming. Four nouns, one state machine.

### Nouns

| Term | Meaning |
|---|---|
| **Card** | Base unit. RSI, an EMA, velocity, a macro constant. Holds value independently. |
| **Combo** | A named pattern of cards that recurs. "Golden cross" = two EMA cards in relation. |
| **Hand** | A played set of cards and combos. "Sneaky snake after a golden cross post earnings." |
| **Deck** | The library every hand draws from. One definition per card, referenced by id. |

### Card anatomy

| Part | Meaning |
|---|---|
| **Face value** | What the card currently reads. RSI = 62. |
| **Printed value** | The traditional default that ships on the card. RSI-14, 50/200 cross. Auto-fills; a hand may override with a modified copy. |
| **Requirement** | The condition that makes the card count as met. Lives on the *play*, not the card — same card, different line per hand. |
| **Counters** | The card's own warning factors. Signs that invalidation is approaching. Replaces "tells". |

### States — the rename

`draw` is dead. The lane is explicit:

| State | Meaning |
|---|---|
| **Priming** | Some requirements met, not all. Shows `2/3`. The "coming up as potential." |
| **Playable** | All requirements met. **This is the possible move** — the state the UI highlights. |
| **Set** | You armed it. Order resting, trigger not fired. |
| **Live** | In the trade. Effect ongoing. |
| **Threatened** | Live, but counters are firing. Approaching invalidation, not yet invalid. |
| **Negated** | Invalidated. Exit. |
| **Resolved** | Closed and logged. |

Two states look alike and mean opposite things — do not merge them:

- **Priming** — not yet true, closing in.
- **Threatened** — currently true, about to fail.

### Rules

1. A card is defined once in the deck. Hands reference it by id, never by copied text.
2. Requirements bind at play time, not at definition time. One card, many lines.
3. Combos roll up: a combo reports `Priming 1/2` or `Playable` from its children. Every node is expandable to the cards beneath it.
4. Every combo declares a completion rule — **all of N**, or **M of N**. That rule is what turns a count into Priming vs Playable.
5. Counters are evaluated independently of requirements. A hand can be Playable and Threatened at once.
6. State propagates upward only. A hand's state is computed from its combos; nothing writes state downward.
7. **Chain** — a hand may reference another hand as a prerequisite. Existing cards already do this ("chaining from reversal"). A chain link is a requirement like any other.
8. Face values are snapshotted at Set and at Resolved. Snapshots are immutable — re-testing swaps the analysis, never the record.

## Consequences

**Easier:** the vocabulary matches how the trade is spoken mid-trade — "hand's playable, counters firing on the second combo." Cognitive load drops, which is the product thesis.

**Easier:** cards become genuinely reusable, because requirements moved off the card.

**Harder:** every combo now needs an explicit completion rule. No implicit "all of them."

**Revisit:** whether Set and Live collapse into one state for users who never rest orders.

## Action items

1. [ ] Rename `StrategyItem` → `Card` throughout the spec.
2. [ ] Add `completionRule` to combo.
3. [ ] Move requirement from card definition to hand reference.
4. [ ] Model counters as a separate evaluated set, not a requirement subtype.
5. [ ] Draw the class diagram against this vocabulary before any code.
