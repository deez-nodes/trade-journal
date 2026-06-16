# Deployment

This document captures how each app in the monorepo is meant to be run in
development and built/served in production. It preserves the deployment
knowledge that previously lived in the Replit scaffolding files.

## Workspace deployment settings

These applied to the workspace as a whole:

- **Router type**: `application`
- **Deployment target**: `autoscale` (horizontally scalable; scale to zero when idle)
- **Post-build step**: `pnpm store prune` (run with `CI=true`)
- **Runtime modules**: Node.js 24, PostgreSQL 16

## Applications

### API Server (`artifacts/api-server`)

- **Package**: `@workspace/api-server`
- **Kind**: `api`
- **Title**: API Server
- **Version**: 1.0.0
- **Listening port**: `8080`
- **Base path**: `/api`
- **Healthcheck path**: `/api/healthz`

Commands:

- **Dev**: `pnpm --filter @workspace/api-server run dev`
- **Production build**: `pnpm --filter @workspace/api-server run build`
  (with `NODE_ENV=production`)
- **Production run**: `node --enable-source-maps artifacts/api-server/dist/index.mjs`
  (with `PORT=8080`, `NODE_ENV=production`)

Note: production runs the bundled output directly with `node` rather than
through pnpm, to keep startup fast.

### Trading Cyber Journal (`artifacts/trading-journal`)

- **Package**: `@workspace/trading-journal`
- **Kind**: `web` (React + Vite)
- **Title**: Trading Cyber Journal
- **Version**: 1.0.0
- **Service name**: `web`
- **Listening port**: `21194`
- **Base path**: `/`
- **Router**: `path`

Commands:

- **Dev**: `pnpm --filter @workspace/trading-journal run dev`
- **Production build**: `pnpm --filter @workspace/trading-journal run build`
- **Serve**: static
- **Published directory**: `artifacts/trading-journal/dist/public`
- **SPA rewrite**: `/*` → `/index.html`

Runtime environment: `PORT=21194`, `BASE_PATH=/`

### Canvas / Mockup Sandbox (`artifacts/mockup-sandbox`)

- **Package**: `@workspace/mockup-sandbox`
- **Kind**: `design`
- **Title**: Canvas
- **Version**: 1.0.0
- **Service name**: Component Preview Server
- **Listening port**: `8081`
- **Base path**: `/__mockup`

Commands:

- **Dev**: `pnpm --filter @workspace/mockup-sandbox run dev`

Runtime environment: `PORT=8081`, `BASE_PATH=/__mockup`

This is a development/design preview tool (component preview server); it has no
production build or serve configuration.
