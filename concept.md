# TradeSlayer × MindsetNow — concept

A trade journal where the 14 order-flow strategy cards (in `card_designs`) are played
like a **Yu-Gi-Oh-style deck**. The pitch: turn discretionary order-flow trading into a
card game with a rigid rules engine, then wrap a loose journal around it. User's stated
long-term plan is combining these components into a journal that is "half rigid, half loose."

## Yu-Gi-Oh mechanic mapping

| Duel mechanic | Trade meaning |
|---|---|
| **Declaration** | Declare the setup you're about to play. |
| **Cost** | Risk debit from Life Points (the daily budget). |
| **Verification** | The card's checklist must pass before it can be played. |
| **Transfer** | deck → hand → field ("summon"). |
| **Shuffle** | Bias reset. |
| **Graveyard** | Resolved-trade archive. |

> Note: this economy/session layer is currently described only here. It has **not** been
> reconciled with the card state machine in `ADR-001`. See the open items in `CLAUDE.md`.

## Role chain

`TRIGGER → FILTER → CONFIRM → ENTRY → EXIT` (sourced from `strategy-cards.html`).

> Conflict flag: `ADR-001` references a different chain — `CONTEXT / CONFIRM / ENTRY /
> MANAGE / LOG`. One of these needs to be made canonical.

## Quant Lab (the Simons layer)

Scores each card and drives **deck thinning** — weak cards get cut. Per-card metrics:

- **N** — sample size
- **win%**
- **expectancy R**
- **PF** — profit factor
- **edge decay**

## Prototype v0.1 (2026-07-24)

Delivered as `tradeslayer-prototype.html` in `card_designs`. A quick visual for a partner,
not a foundation.

**What it contains:**
- Floating 3D card meridian, with **wide card spacing** per user preference.
- 3D VWAP scene in three.js (three **r128**, inlined).
- Duel-protocol pipeline.
- Quant lab with sample stats.

**User direction at the time:**
- Quick visual for a partner.
- Quant-lab slice first.
- A new **"alien frame"** wrapping the *existing* card content (not a redesign of card interiors).
- User **vetoed** the persisted Cowork artifact — committed the file to the folder instead.

## Why

The user's long-term plan is combining these components (card engine, quant lab, duel
protocol, 3D views) with a journal that is "half rigid, half loose."

## How to apply (build guidance)

- Future builds = a real **Vite + React + Mantine** app. The v0.1 inlined-HTML approach
  does not carry forward.
- Keep the user's palette: green `#00d4a0`, red `#ff4560`, yellow `#f0b040`,
  blue `#4090ff`, orange `#ff7040`; **IBM Plex Mono**; near-black background.
- The palette passes CVD/contrast checks on dark **when used semantically** — not as a
  multi-series categorical palette.
