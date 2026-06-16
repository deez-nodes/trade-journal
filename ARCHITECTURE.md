# Architecture

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### Trading Cyber Journal (`artifacts/trading-journal`)
- **Type**: React + Vite web app
- **Preview path**: `/`
- **Purpose**: Personal trading journal with interactive charts, indicator analysis, and performance tracking
- **Pages**: Dashboard, Trade Ledger, Trade Detail (with TradingView chart embed), Trade Form (create/edit), Strategy Playbook (checklists), Analytics (equity curve, by-symbol breakdown)
- **Shared frontend helpers**: `src/lib/format.ts` (money/percent/date formatting, PnL color tokens `text-win`/`text-loss`), `src/lib/queries.ts` (`invalidateTradeData` — call after any trade mutation), `src/components/outcome-badge.tsx`, `src/components/trading-view-chart.tsx`
- **Dates** are date-only ISO strings (YYYY-MM-DD); format with `formatDate` (parseISO), never `new Date(str)` (UTC shift)

### API Server (`artifacts/api-server`)
- **Type**: Express 5 API
- **Routes**: `/api/trades`, `/api/strategies`, `/api/stats/summary`, `/api/stats/by-symbol`, `/api/stats/equity-curve`, `/api/stats/recent-trades`
- **DB**: `trades` and `strategies` tables in PostgreSQL
- **Conventions**: validate requests and responses with `@workspace/api-zod` schemas; trade row serialization lives in `src/lib/trade-serializer.ts`; errors leave as JSON via the handlers in `app.ts`
- **Known gap**: no authentication yet — the API is public

### Mockup Sandbox / Canvas (`artifacts/mockup-sandbox`)
- **Type**: React + Vite component preview server (design tooling)
- **Base path**: `/__mockup`
- **Purpose**: Local preview/sandbox environment for building and inspecting UI components in isolation

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Workspace Structure

Packages are organized under:

- `artifacts/*` — deployable apps (web frontends, API server, design sandbox)
- `lib/*` and `lib/integrations/*` — shared libraries (`@workspace/api-spec`, `@workspace/api-zod`, `@workspace/api-client-react`, `@workspace/db`)
- `scripts` — workspace tooling scripts

TypeScript uses project references via `tsconfig.base.json` / `tsconfig.json`,
and `pnpm run typecheck` builds all referenced projects plus per-artifact
typechecks. See `DEPLOY.md` for how each app is run and deployed.
