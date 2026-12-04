# Architecture Decision Log

## DEC-001 — MongoDB via Mongoose ODM
- **Decision:** Use MongoDB (shared database, shared collections with `tenantId`) via Mongoose in TypeScript.
- **Why:** PRD v1.1 and Architecture Pack v1.1 mandate MERN (MongoDB) and tenant-scoped shared collections. MongoDB Server is running locally on the host. Mongoose provides schema validation, indexes, TTL support for revoked tokens, and clean repository isolation.
- **Alternatives considered:** Keeping `.data/marketedge-db.json` flat file (not production-ready, fails concurrency/indexing NFRs); raw `mongodb` driver (requires manual schema/index boilerplate).
- **Impact:** Replaces `server/store.ts` JSON persistence with MongoDB repositories while preserving deterministic seeding on empty DB.
- **Date:** 2026-12-04

## DEC-002 — Dual API Path Mounting (`/api` + `/api/v1`) & Unified Error Shape
- **Decision:** Mount all API routers at both `/api` and `/api/v1`, and return error JSON containing both `{ success: false, message, code, errors }` and `error: message`.
- **Why:** Master Prompt specifies `/api/v1/` and `{ success: false, message, code, errors }`, while the existing React frontend (`src/lib/api.ts`) calls `/api/...` and reads `data.error`. Supporting both avoids breaking any frontend screen.
- **Alternatives considered:** Rewriting all frontend API calls to `/api/v1/` (unnecessary churn in `src/`).
- **Impact:** Zero breaking changes to frontend; strict compliance with API standards.
- **Date:** 2026-12-04

## DEC-003 — Keep Single-Project Root Structure (`server.ts` + `server/`)
- **Decision:** Organize backend layers inside `server/` (`config/`, `models/`, `repositories/`, `services/`, `controllers/`, `routes/`, `middlewares/`, `validators/`, `workers/`, `tests/`) with `server.ts` as the Express + Vite bootstrapper.
- **Why:** Master Prompt Section 18 instructs adapting to existing backend structure rather than unnecessarily restructuring working files (`package.json`, `vite.config.ts`, `tsconfig.json`).
- **Alternatives considered:** Moving everything into a separate `backend/` package (breaks existing scripts and single-port dev flow).
- **Impact:** Preserves `npm run dev`, `npm run build`, `npm run lint`, and single-origin Vite/API serving on port `3000`.
- **Date:** 2026-12-04

## DEC-004 — Demo Auto-Login & Seeded User Passwords
- **Decision:** Gate `POST /api/auth/demo` behind `ENABLE_DEMO_AUTH` (enabled in development, disabled in production) and assign `scrypt` password hashes (`DEMO_USER_PASSWORD`, default `MarketEdge@2026`) to all seeded users instead of allowing unhashed accounts to be claimed on first sign-in.
- **Why:** Eliminates the security flaw where unhashed users could be claimed with any 8-char password while preserving dev/demo UX (`src/App.tsx` auto-bootstrap in dev, fallback to `SignInPage` in production).
- **Alternatives considered:** Removing `/api/auth/demo` immediately (would break `App.tsx` auto-bootstrap in dev).
- **Impact:** Safe by default in production; seamless in development.
- **Date:** 2026-12-04
