# Workspace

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
- **Pages**: Dashboard, Trade Ledger, Trade Detail (with TradingView chart embed), Trade Form (create/edit), Analytics (equity curve, by-symbol breakdown)

### API Server (`artifacts/api-server`)
- **Type**: Express 5 API
- **Routes**: `/api/trades`, `/api/stats/summary`, `/api/stats/by-symbol`, `/api/stats/equity-curve`, `/api/stats/recent-trades`
- **DB**: `trades` table in PostgreSQL

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
