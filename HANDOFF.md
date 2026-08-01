# HANDOFF — card rules framework backend

**Branch:** `deez-nodes/card-rules-framework-backend-a22bfa`
**Worktree:** `C:\Users\mintz\Documents\GitHub\trade-journal\.claude\worktrees\card-rules-framework-backend-a22bfa`
**Last updated:** 2026-07-26

> Moved here from the `card-rules-framework-design-45554e` worktree. `HANDOFF.md`,
> `DESIGN-001-card-rules-backend.md`, and `lib/db/src/schema/types.ts` were copied across;
> the originals are still untracked over there and can be deleted.

---

## State on disk — verified, not assumed

| file | state |
|---|---|
| `DESIGN-001-card-rules-backend.md` | **complete**, 9 sections, ER + class + state diagrams |
| `lib/db/src/schema/types.ts` | **written** — shared unions, `CardParams`, `JsonLogicRule` |
| `lib/db/src/schema/decks.ts` | **written** — `decksTable` |
| `lib/db/src/schema/cards.ts` | **written** — `cardsTable`, `countersTable` |
| `lib/db/src/schema/combos.ts` | **written** — `combosTable`, `comboMembersTable` |
| `lib/db/src/schema/hands.ts` | **written** — `handsTable`, `handNodesTable`, `handEventsTable`, `handSnapshotsTable` |
| `lib/db/src/schema/bars.ts` | **written** — `barsTable`, composite PK |
| `lib/db/src/schema/index.ts` | **updated** — re-exports all six new modules |
| `node_modules` | **installed** — `pnpm install` at worktree root |

All six schema files confirmed present via `ls lib/db/src/schema/`. Nothing committed yet on this branch.       

### Typecheck — green

| command | exit |
|---|---|
| `pnpm install` | **0** |
| `pnpm run typecheck` | **0** — `tsc --build` + all 4 of `api-server`, `mockup-sandbox`, `trading-journal`, `scripts` |
| `tsc --build --force` (direct, all project refs) | **0** |

`pnpm-workspace.yaml` gained an `allowBuilds: { esbuild: true }` stanza — approved by the user this
session. Before it, plain `pnpm run typecheck` exited 1 *before any TypeScript ran*: pnpm 11.15.1
re-verifies deps before running a script, and that nested `pnpm install` failed with
`ERR_PNPM_IGNORED_BUILDS: esbuild@0.27.3`. Pre-existing, unrelated to the schema work.

esbuild's postinstall now runs; on this machine it could not find `@esbuild/win32-x64` on disk and
installed it via npm as a fallback. It reported `Done` and the install exits 0.

---

## Decisions already made — do not re-litigate

1. **Reference architecture is TradingView / Pine Script.** A card is a study, a requirement is a condition on it,
   a combo is confluence, Playable is the buy arrow, signal fires once per bar close.
2. **Trello/Todoist framing was explicitly rejected by the user.** Do not reintroduce it. Nothing in the schema 
   ever depended on it.
3. **Requirements are computed, not hand-ticked.** No checkbox model.
4. **Three orthogonal axes**, projected to the ADR's seven labels by `StateProjector`:
   `lifecycle` (stored) · `readiness` (computed roll-up) · `threat` (computed counters).
   Driven by ADR rule 5 — a hand can be Playable and Threatened at once, so one enum cannot hold it.
5. **Split line:** the tree is countable structure (rows, must report `1/2` and drill down per rule 3); the leaf is
   an opaque predicate (one JSONLogic document).
6. **No `indicator_values` table** — studies recompute from `bars` on demand.
7. **`bars` is stored** so rule 8 re-testing is reproducible.

### Libraries — verified against npm 2026-07-26

| purpose | package | version |
|---|---|---|
| indicator math | `trading-signals` | 8.0.0 (published 2026-07-24, TS-native) |
| boolean expressions | `json-logic-js` + `@types/json-logic-js` | 2.0.5 / 2.0.8 |
| market data | `ccxt` 4.5.68 **or** `yahoo-finance2` 4.0.0 | open decision |

Rejected: `technicalindicators` — last published 2023-07-12.

---

## Next steps, in order

Schema layer (steps 1–7 of the original list) is **done** and typechecks. What is left:

1. Commit the schema layer — nothing on this branch is committed yet.
2. Migration SQL. `drizzle-kit generate` has **not** been run; no migration exists. Three things in
   §3 cannot come from the schema file and must be hand-written into it:
   - `REVOKE UPDATE, DELETE ON hand_snapshots` (or a `BEFORE UPDATE` trigger) — rule 8.
   - chain-cycle check — recursive CTE in `ChainResolver`, not SQL.
   - `threshold ≤ child count` — `CompletionRule.validate()`, not SQL.
3. Domain layer, then eval layer, then routes — file plan is §9 of the design doc.

Column lists, constraints, and indexes are all in **§3 of `DESIGN-001-card-rules-backend.md`** — work from that,
it is the spec.

### Judgment calls made while writing the schema — not in the spec, worth a look

- `combo_members.default_requirement` is `NOT NULL`. §3 does not state nullability; `{}` covers "no printed line".
- `cards.indicator` is nullable — macro and price cards have no `trading-signals` class.
- `cards.printed_params` is `NOT NULL DEFAULT '{}'`.
- `hands` got the same `(completion_rule = 'M_OF_N') = (threshold IS NOT NULL)` check that §3's constraint      
  table lists only for `combos` and `hand_nodes`. §3's prose says the hand *is* the outermost combo, so the     
  invariant follows — but it is an addition to the table.
- `hand_nodes` discriminant check treats `combo_id` and `label` as optional on `COMBO` nodes, per the §3 note   
  that a null `combo_id` means an ad-hoc group.
- `counters` and `combo_members` have no `created_at`/`updated_at` — §3 does not give them any, so their        
  insert schemas omit only `id`, departing from the `omit({ id, createdAt, updatedAt })` house pattern.
- FK delete actions are not in §3 at all. Used: `cascade` from a deck/hand down to its own rows,
  `restrict` where a definition is referenced (`combo_members.card_id`, `hand_nodes.card_id`,
  `hand_nodes.prerequisite_hand_id`), `set null` for `hands.trade_id` and `hand_nodes.combo_id`.

---

## Gotchas

- **`node_modules` is installed now.** If starting a fresh worktree again, `pnpm install` at the root first.    
- **`cards.ts` and `hands.ts` import each other** — `counters.hand_id` needs `hands`, `hand_nodes.card_id` needs
  `cards`. The cycle is safe *only* with the column-level lazy form, annotated to break TS's inference cycle:   
  ```ts
  handId: integer("hand_id").references((): AnyPgColumn => handsTable.id)
  ```
  Verified in `drizzle-orm@0.45.1`: `buildForeignKeys` wraps the callback and does not invoke it at `pgTable()` 
  time. The third-arg `foreignKey({ foreignColumns: [otherTable.id] })` form **is** eager and will break on a   
  circular import — use it only for same-table references, as `hand_nodes` does.
- **Do NOT run `drizzle-kit push`** (`pnpm --filter @workspace/db run push`). It mutates a live database. Human 
  go-ahead required, and `DATABASE_URL` must be confirmed to point somewhere safe first.
- **drizzle-orm is `^0.45.1`** — the third `pgTable` argument returns an **array** of constraints, not an object.
- **Self-referencing composite FK on `hand_nodes`** is the one fiddly bit. It keeps a node's parent inside its own
  hand:
  ```ts
  (t) => [
    unique("hand_nodes_hand_id_id_key").on(t.handId, t.id),
    foreignKey({
      columns: [t.handId, t.parentId],
      foreignColumns: [t.handId, t.id],
      name: "hand_nodes_parent_fk",
    }).onDelete("cascade"),
  ]
  ```
- **Match existing file style** in `trades.ts` / `strategies.ts`: `pgTable` + `createInsertSchema(...).omit({ id,
  createdAt, updatedAt })` + `InsertX` / `X` type exports. Import `z` from `"zod/v4"` (zod is `^3.25.76`, the v4
  subpath release).
- **Comments stay sparse** — match the density of the existing schema files.
- **`pnpm run <script>` re-runs `pnpm install` first** (pnpm 11 deps-status check) and inherits none of the     
  `--config.*` flags you pass to the outer command. To typecheck without touching `pnpm-workspace.yaml`, call the
  compiler directly: `node node_modules/typescript/bin/tsc --build`, plus `tsc -p tsconfig.json --noEmit` in each
  of `artifacts/*` and `scripts`. That is exactly what the `typecheck` script expands to.

---

## Open questions — ANSWERED by the user 2026-07-26

All four resolved. Every answer confirms what the schema already modelled, so **no schema changes follow**.     

1. **Market data source: `ccxt` 4.5.68.** Crypto-first, matches the sibling `coinbase-tradeslayer` repo.        
   Sits behind `MarketDataPort`, so it stays reversible.
2. **ADR finding A: threat becomes a badge**, not a row in the ADR states table. User-facing vocabulary is      
   unchanged; §2's three-axis split stands as built. *ADR-001 still needs this edit — not yet applied.*
3. **ADR finding B: counters allowed at BOTH card and hand scope.** `counters.hand_id` is approved — the        
   nullable column and its `num_nonnulls(card_id, hand_id) = 1` check stay as written. *ADR-001 amendment       
   still outstanding.*
4. **ADR finding C: `Negated → Resolved` is legal.** `RESOLVED` is the single terminal state; `hands.resolution`
   carries the reason.

> Raised and not resolved: the product targets the **ICT trading community**, which skews forex/futures.        
> Neither `ccxt` (crypto) nor `yahoo-finance2` (equities) covers that well. `ccxt` was chosen anyway and the    
> port keeps it swappable, but the asset-class gap is real and unaddressed.

---

## Source documents arrived 2026-07-26 — `docs/`

The user supplied `ADR-001-card-rules-framework.md`, `concept.md`, and the TradeSlayer `CLAUDE.md`
(kept as `docs/TRADESLAYER-CLAUDE.md`). DESIGN-001 cites ADR-001 throughout but was written without it
in hand. Now checked.

**All eight ADR rules are correctly reflected in the committed schema.** Rule 1 → `cards.key` + `deck_id`;      
2 → `hand_nodes.requirement`; 3 → the node tree and `NodeResult.children`; 4 → `CompletionRule`;
5 → the separate counter pass; 6 → upward-only roll-up; 7 → `CHAIN_LINK`; 8 → `hand_snapshots` on the
SET and RESOLVED transitions. The seven `PresentedState` labels match the ADR states table exactly.
ADR action items 1–5 are all satisfied by the schema plus DESIGN-001 §4.

Finding A is confirmed as a real contradiction in the ADR's own text: the states table says
"Threatened — Live, but counters are firing" while rule 5 says a hand can be Playable and Threatened
at once. The approved badge answer resolves it.

### Reconciliation decisions — ANSWERED by the user 2026-07-26

All three resolved, and **none of them changes the schema or the domain plan**.

1. **Canonical role chain: ADR-001's `CONTEXT / CONFIRM / ENTRY / MANAGE / LOG`.**
   Closes `TRADESLAYER-CLAUDE.md` open item 2. `concept.md`'s `TRIGGER → FILTER → CONFIRM → ENTRY → EXIT`       
   is superseded — but it was sourced from `strategy-cards.html`, so **expect the 14-card corpus to be
   authored against the dead chain** and to need remapping at migration time.
2. **Role is structure, not a column.** A role is a grouping *within* a hand, so a hand carries one root        
   `COMBO` node per role and `hand_nodes.label` holds the role name. No new column on `cards` or
   `hand_nodes`. Convention for the routes plan: create the five root combos in chain order using
   `position` 1–5.
3. **Economy layer stays deferred.** `LifecycleMachine` ships with the readiness guard only. Cost and
   Life Points need session and budget tables that do not exist; that is its own design pass and its own        
   plan. `TRADESLAYER-CLAUDE.md` open item 3 stays open, deliberately.

### Gaps the ADR and concept expose that DESIGN-001 does not model

1. **Role chain — unresolved conflict, carried from `TRADESLAYER-CLAUDE.md` open item 2.**
   ADR-001 says existing strategy cards use `CONTEXT / CONFIRM / ENTRY / MANAGE / LOG`.
   `concept.md` says `TRIGGER → FILTER → CONFIRM → ENTRY → EXIT` (sourced from `strategy-cards.html`).
   **Neither is in the schema.** `cards.category` is `indicator|derivative|macro|price` — a data-type
   taxonomy, not a role. If a card carries a role, that is a new column, and whether it sits on `cards`
   (a property of the card) or on `hand_nodes` (a property of the play, like `requirement`) is exactly
   the rule-2 question.
2. **Economy / session layer — entirely unmodeled**, `TRADESLAYER-CLAUDE.md` open item 3.
   Declaration, Cost, Life Points (a daily risk budget), Verification, Transfer, Shuffle, Graveyard exist       
   only in `concept.md` and have no defined relationship to the state machine. The obvious hook is the
   `UNARMED → SET` transition — arming a hand is the Declaration, and Cost debits the budget — which is
   precisely the guard `LifecycleMachine` implements. Today that guard checks only `readiness = PLAYABLE`.      
3. **The 14 order-flow strategy cards** in `card_designs` are the real deck corpus and are a better
   migration source than `strategies` rows (§8). Not present anywhere on this machine.
4. **Frontend stack mismatch.** `TRADESLAYER-CLAUDE.md` says the real app is **Vite + React + Mantine**;        
   `artifacts/trading-journal` here is React + shadcn/ui. Frontend only — does not touch this backend.
5. ADR "Revisit" item — whether `SET` and `LIVE` collapse for users who never rest orders. DESIGN-001 §7        
   costs this at a `StateProjector` lookup change plus one lifecycle edge, no schema change.

---

## Second batch, 2026-07-26 — `Architecture_SystemDesign.md`, `preTradeChecklist.md`, three HTML artifacts      

`seven-segment-state-machine.html` (17:02, the newest artifact of the batch) is the highest-value one.
Its `CARD_STATES` array reproduces the ADR's seven states verbatim and tags `Set` and `Resolved` with
"snapshot taken (Rule 8)" — independent confirmation that `LifecycleMachine` signalling a snapshot on
exactly those two transitions is right.

`tradeslayer-depth-3d.html` is a liquidity depth-surface view (frontend only).
`tradeslayer-prototype.html` is 662 KB of which nearly all is inlined three.js — its 85 "weight" hits are       
shader code, not domain data. Neither is a design source for the backend.

### Confirmed, no change needed

- **The `force` + reason override on `UNARMED → SET` is correct.** `TILT_STATES` says overrides become
  "trackable, **not blocked**", and `Locked` is "a full-screen interrupt, **not an automatic lockout** —        
  manual trigger only". `Architecture_SystemDesign.md`'s "warnings or hard stops" resolves to the warning       
  path. DESIGN-001 §5's reasoning holds.
- **Explicit, deterministic state machines** over probabilistic output — `Architecture_SystemDesign.md` §3      
  states this directly; the `LEGAL` transition table is exactly that.
- **Decomposition to atomic numericals** before composing higher-order signals — the card/combo split
  already encodes it (ADR rule 1).

### New gaps — these are real and some are load-bearing

1. **Counters carry integer weights and threat is a banded sum — not a boolean.** The `TRACE` log reads
   `"Counter fired: momentum divergence weight 2 → Σ=2, band = Threatened"` and
   `"weight-3 flag, Σ≥3 — single flag fatal alone (§4.2)"`.
   The schema has `counters.severity` (`info|warn|critical`) and **no weight column**; the domain derives       
   `threat = firing.length > 0`. Both are wrong against this. Needs a `counters.weight` integer and a
   band function over Σ. **The referenced "§4.2" spec is not in anything supplied** — the band thresholds       
   are unknown beyond "Σ≥3 is fatal alone".
2. **Face values can be categorical.** The checklists need Wyckoff phase
   (Accumulation/Markup/Distribution/Markdown), Volume Profile shape (P/b/D), and Market Regime
   (Trending/Ranging/Volatile). `cards.value_type` allows only `numeric|boolean` and the domain's
   `FaceValue` is `number | boolean | string | null`.
3. **Much of the real checklist corpus is not computable.** "Gut Feeling check for AI Tagging",
   "How much am I willing to lose? $___", "Technical reasons for Stop Loss: ___", "Check News/Macro
   events" are user-attested, not derived from bars. This collides head-on with the standing decision
   *"Requirements are computed, not hand-ticked. No checkbox model."* — and the Master Pre-Trade Checklist      
   is precisely the "Pre-Execution Gatekeeping" that `Architecture_SystemDesign.md` §3 mandates.
4. **A third ordering taxonomy.** `Architecture_SystemDesign.md` §2 mandates strict flow through
   Layer 0 Gate → 1 Context → 2 Signal → 3 Confirmation → 4 Risk & Sizing → 5/6 Sentiment & Patterns.
   This overlaps the ADR role chain at Context and Confirmation but is a different axis (signal
   composition priority, not trade workflow). Nothing models it.
5. **Source attribution is mandatory and unmodelled.** §1: every mathematical model must record who
   introduced it, why it exists, and what market constraint it measures. `cards` has only `description`.        
6. **`trading-signals` may not cover the required math.** §1 demands peer-reviewed order-flow foundations       
   — Hasbrouck OFI, Cartea–Jaimungal–Penalva Poisson intensity, López de Prado fractional differencing.
   `trading-signals` is classic TA (RSI, EMA, ATR). **This is a live risk to the eval-layer plan**, which       
   was going to wrap it.
7. **Triple Barrier labelling** (§3, path-dependent) versus `trades.outcome` as free text
   `win|loss|breakeven|open`.
8. **Tilt state machine** — `Normal` 0–30 / `Caution` 31–60 / `Tilt` 61+ / `Locked` (manual only).
   A second, orthogonal state machine. Belongs with the deferred economy/session layer.
9. **Palette drift.** `seven-segment-state-machine.html` uses acid `#e8ff47` plus green `#00e5a0`,
   yellow `#f5a623`, red `#ef4444`, blue `#3b82f6`. `TRADESLAYER-CLAUDE.md` specifies green `#00d4a0`,
   red `#ff4560`, yellow `#f0b040`, blue `#4090ff`, orange `#ff7040`. Different palettes; the CLAUDE.md
   one is declared authoritative there.
10. **`preTradeChecklist.md` is a raw export, not a spec.** Each checklist repeats 2–3× and it carries
    non-trade content (an anime watchlist, a stock-plays list). Deduplicated it is **8 checklists**:
    Master Pre-Trade, Wyckoff, Mean Reversion, VWAP, Volume Profile, FVG, Bollinger Bands, Regime.
    Some lines are struck through — presumably retired. Needs curation before it seeds a deck.
11. **Unknown references:** "§4.2" (counter bands) and "Review question queued for B4" point at documents       
    not supplied.

### Second-batch decisions — ANSWERED by the user 2026-07-26

1. **Categorical face values: adopted.** `ValueType` gains `categorical`; the domain's `FaceValue`
   becomes `number | boolean | string | null`. Landed before Task 2 so nothing needs retrofitting.
2. **Manual checks: allowed.** User: *"I'm open to checkboxes for manual check of certain things. This
   app should be flexible regardless."* This relaxes the standing *"requirements are computed, not
   hand-ticked"* decision — deliberately, and only here. `CardCategory` gains `manual`.
   **Deferred on purpose:** how a manual card's value is actually supplied. `IndicatorPort` stays the
   single "what does this card read now" seam, and an eval-layer adapter decides whether that means
   computing from bars or reading an attestation. That adapter will need hand/node context, which
   `IndicatorPort.value(card, params, window)` does not currently carry — **resolve this in the eval plan**,    
   not the domain plan. No attestation table exists yet.
3. **Counter weights: BLOCKED, awaiting §4.2.** The user asked me to find it first. I searched
   `C:\0_inbox`, `C:\1_workbench`, and all of `Documents\GitHub`: the only occurrence of
   "single flag fatal alone" anywhere is the TRACE string inside `seven-segment-state-machine.html`
   itself. (`trade-slayer/CLAUDE.md` matched "4.2" only as a Tailwind version.) **§4.2 is not on this
   machine.** Until it is supplied, `counters` keeps `severity` with no `weight` column and the domain
   keeps `threat = firing.length > 0`. Both are known-wrong against the trace — see gap 1 above.

### Product constraints now on record (frontend, not this plan)

Palette green `#00d4a0` / red `#ff4560` / yellow `#f0b040` / blue `#4090ff` / orange `#ff7040`;
IBM Plex Mono; near-black background. **These pass CVD/contrast on dark only when used semantically** —
never as an arbitrary categorical chart palette. Wide card spacing in the meridian is an explicit
preference. The "alien frame" wraps existing card content rather than redesigning card interiors.
The user vetoed persisted Cowork artifacts — commit files to the repo instead.

---

## Superseded — the original loop prompt

The Ralph loop that produced the schema layer is cancelled. Execution continues under
`superpowers:subagent-driven-development` against a written plan. Kept for provenance only:

```
Continue the card rules framework backend in this worktree. Read HANDOFF.md first, then
DESIGN-001-card-rules-backend.md §3 for the schema spec.

Work the "Next steps" list in order, one file per iteration. After each file, re-read
HANDOFF.md's Gotchas before writing. Update the "State on disk" table in HANDOFF.md as
each file lands.

Hard rules:
- Never run drizzle-kit push or any command that mutates a database.
- Do not answer the four Open Questions yourself — leave them and keep going.
- Do not reintroduce Trello/Todoist framing; it was explicitly rejected.
- Verify a file exists on disk before recording it as done.

Stop and report when index.ts is updated and pnpm run typecheck passes (run pnpm install
first — this worktree has no node_modules).
```