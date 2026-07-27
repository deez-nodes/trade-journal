# TradeSlayer — project context

> Working memory for Claude Code. This file is auto-loaded. It's the short version;
> the authoritative detail lives in `ADR-001-card-rules-framework.md` and
> `concept.md` (repo root). When they disagree, those win.

## What this is

TradeSlayer × MindsetNow — a trade journal where 14 order-flow strategy cards are
played like a Yu-Gi-Oh-style deck. You declare a setup, pay risk from a daily budget,
verify the card's checklist, and "summon" it into a live trade. Resolved trades go to
an archive; a quant layer scores each card and thins the deck over time.

The long-term product is "half rigid, half loose" — a structured card/state engine
combined with a free-form journal.

## Current status

**Prototype v0.1** (2026-07-24) — `tradeslayer-prototype.html` (not present in this
repo — discarded, never committed), a single-file throwaway built as a quick visual
for a partner. It had: a floating 3D card meridian, a 3D VWAP scene (three.js r128,
inlined), a duel-protocol pipeline, and a quant lab with sample stats. It was a demo,
not a foundation — the inlined-HTML approach does **not** carry forward.

## Build target

The real app is **Vite + React + Mantine**. Rebuild from the concept and the ADR, not
from the prototype HTML. Reuse the prototype only as a visual reference.

## Environment & commands

- Node 24 is the declared runtime (see `ARCHITECTURE.md`/`DEPLOY.md`); no `.nvmrc`/
  `.node-version` pins it locally — this machine currently runs v26.5.0. pnpm 11.15.1
- pnpm workspace monorepo: packages in `artifacts/*`, `lib/*`, `lib/integrations/*`,
  `scripts` (see `pnpm-workspace.yaml`)
- Install: `pnpm install`
- Dev (API + trading journal): `pnpm dev`
- Typecheck: `pnpm run typecheck`
- Build: `pnpm run build`
- No linter configured (no eslint, no lint script; `prettier` is a devDependency but
  unwired)
- No test runner configured (no test files or framework present)

## Design system

- **Palette:** green `#00d4a0`, red `#ff4560`, yellow `#f0b040`, blue `#4090ff`, orange `#ff7040`
- **Type:** IBM Plex Mono
- **Background:** near-black
- **Constraint:** these colors pass CVD/contrast on dark **only when used semantically**
  (color carries state meaning). Do **not** use the five as an arbitrary categorical
  chart palette — that breaks the contrast/CVD guarantees.

## Core vocabulary (authoritative: `ADR-001-card-rules-framework.md`)

Speak the trade the way the cards do. Four nouns, one state machine.

| Noun | Is |
|---|---|
| **Card** | Base unit — RSI, an EMA, velocity, a macro constant. Holds value on its own. |
| **Combo** | A named recurring pattern of cards ("golden cross"). |
| **Hand** | A played set of cards + combos. |
| **Deck** | The library every hand draws from; one definition per card, referenced by id. |

States (propagate **upward only**): `Priming` → `Playable` → `Set` → `Live` →
(`Threatened`) → `Negated` / `Resolved`.

- **Playable** is the highlighted "you can make this move now" state.
- **Priming** = not yet true, closing in. **Threatened** = currently true, about to fail.
  They look alike and mean opposites — never merge them.

## Conventions & gotchas (learned building v0.1)

- **Wide card spacing** in the meridian — explicit user preference, keep it.
- The new **"alien frame"** wraps *existing* card content. Don't redesign card interiors.
- **Quant-lab slice first** when prioritizing a build order.
- User **vetoed persisted Cowork artifacts** — commit files to the folder/repo instead.

## Where things live

- `ADR-001-card-rules-framework.md` — card rules framework: vocabulary + state
  machine. **Authoritative** for all naming.
- `concept.md` — full concept, the Yu-Gi-Oh mechanic mapping, the quant lab, the
  role chain, and the v0.1 prototype log + rationale.
- `ARCHITECTURE.md` — the actual tracked codebase (pnpm monorepo, Express 5 API,
  React/Vite trading journal). **Authoritative** for what's currently built.
- `DEPLOY.md` — how each app runs in dev and production.

## Open reconciliation items

Carried over from the old project — decide these before building far, because a fresh
agent will otherwise pick one at random:

1. **Three vocabularies coexist.** ADR-001 (2026-07-26) is the newest and is
   authoritative for card/state naming. The other two layers below are not yet folded in.
2. **Role-chain conflict.** ADR-001 references `CONTEXT / CONFIRM / ENTRY / MANAGE / LOG`;
   the concept doc uses `TRIGGER → FILTER → CONFIRM → ENTRY → EXIT`. Pick one canonical chain.
3. **Duel mechanics unmapped.** The session/economy layer (Cost, Life Points, Verification,
   Transfer, Shuffle, Graveyard) lives only in the concept doc and has no defined
   relationship to the ADR state machine yet. Decide if/how the economy layer hooks into
   card states.
