# HANDOFF — card rules framework backend

**Branch:** `deez-nodes/card-rules-framework-design-45554e`
**Worktree:** `C:\Users\mintz\Documents\GitHub\trade-journal\.claude\worktrees\card-rules-framework-design-45554e`
**Last updated:** 2026-07-26

---

## State on disk — verified, not assumed

| file | state |
|---|---|
| `DESIGN-001-card-rules-backend.md` | **complete**, 9 sections, ER + class + state diagrams |
| `lib/db/src/schema/types.ts` | **written** — shared unions, `CardParams`, `JsonLogicRule` |
| `lib/db/src/schema/decks.ts` | **not created** — write errored, must be redone |
| `cards.ts` `combos.ts` `hands.ts` `bars.ts` | **not started** |
| `lib/db/src/schema/index.ts` | untouched — still only exports `trades`, `strategies` |

`git status` shows exactly two untracked files: `DESIGN-001-card-rules-backend.md`, `lib/db/src/schema/types.ts`.
Nothing committed yet on this branch.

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

1. `lib/db/src/schema/decks.ts` — `decksTable` (id, name, ownerId nullable, timestamps)
2. `lib/db/src/schema/cards.ts` — `cardsTable`, `countersTable`
3. `lib/db/src/schema/combos.ts` — `combosTable`, `comboMembersTable`
4. `lib/db/src/schema/hands.ts` — `handsTable`, `handNodesTable`, `handEventsTable`, `handSnapshotsTable` (largest)
5. `lib/db/src/schema/bars.ts` — `barsTable`, composite PK `(source, symbol, timeframe, ts)`
6. `lib/db/src/schema/index.ts` — add re-exports
7. `pnpm install` then `pnpm run typecheck`

Column lists, constraints, and indexes are all in **§3 of `DESIGN-001-card-rules-backend.md`** — work from that,
it is the spec.

---

## Gotchas

- **No `node_modules` in this worktree.** Nothing can typecheck until `pnpm install` runs at the worktree root.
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

---

## Open questions for the human — do not guess these

1. **Market data source:** `ccxt` (crypto, matches the sibling `coinbase-tradeslayer` repo) or `yahoo-finance2`
   (equities)? Sits behind `MarketDataPort`, so it does not block the schema.
2. **ADR finding A** — rule 5 contradicts the definition of Threatened. Needs an ADR amendment.
3. **ADR finding B** — strategy-scoped invalidators have no home; counters are card-scoped. Proposed
   `counters.hand_id` is modelled but unapproved.
4. **ADR finding C** — is `Negated → Resolved` legal? Modelled as yes, with `hands.resolution` carrying the reason.

Product context stated by the user: this ships as a sellable product aimed at the ICT trading community.

---

## Paste-able loop prompt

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
