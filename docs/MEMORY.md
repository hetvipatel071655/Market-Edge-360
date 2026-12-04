# PROJECT MEMORY

## Current State
- **Backend status:** Production-ready MERN modular monolith implemented in `server.ts` + `server/` backed by MongoDB (`marketedge360`).
- **Current module:** All Phase 1 (P0) and core Phase 2 (P1) backend endpoints complete and verified.
- **Implementation phase:** Complete for MVP + P1 reporting/operations; only deferred P2/external integrations remain.

## Completed
- `config/`, `models/`, `repositories/`, `middlewares/`, `validators/`, `services/`, `controllers/`, `routes/`, `workers/`, `utils/`
- Auth & Profile: `demo`, `signin`, `accept-invite`, `signout`, `PATCH /auth/profile`
- Workspaces & Team: `GET /workspace`, `POST /workspaces`, `PATCH /workspace/settings`, `POST /team/invite`, `PATCH /team/:memberId/role`, `PATCH /team/:memberId/status` (with deactivated-owner lead flagging)
- SEO & Competitors: `POST /websites`, `PATCH /websites/:id`, `POST /websites/:id/audit` (sync & `?async=true`), `GET /websites/:id/audits`, `GET /websites/:id/audits/compare`, `PATCH /websites/:id/issues/:issueId`, `POST /DELETE` keywords, competitors & observations
- Campaigns & CRM: `GET /campaigns`, `POST /campaigns`, `POST /campaigns/:id/expenses`, `PATCH /campaigns/:id/revenue`, `GET /campaigns/:id/export`, `POST/PATCH /properties`, `GET/POST /leads`, `PATCH /leads/:id/assign`, `POST /leads/:id/followups`, `PATCH /leads/:id/stage`
- Reports & Alerts: `POST /reports`, `POST /reports/export-log`, `GET /reports/:id/export`, `GET /notifications`
- Verified `tsc --noEmit`, `13/13` unit & MongoDB integration tests, `vite build`, and live `server.ts` startup.

## In Progress
- None.

## Important Decisions
- `DEC-001`: MongoDB via Mongoose (shared DB, shared collections, `tenantId` indexed).
- `DEC-002`: Dual mount `/api` and `/api/v1`; errors include both `error` and `message` for frontend compatibility.
- `DEC-003`: Keep single-project TypeScript layout (`server.ts` + `server/`).
- `DEC-004`: Gate `/api/auth/demo` via `ENABLE_DEMO_AUTH`; seeded users use `scrypt` password hashes (`DEMO_USER_PASSWORD`).

## Important Constraints
- Preserve `src/lib/api.ts` and `src/types.ts` (`WorkspaceSnapshot` contract).
- Enforce server-side `tenantId` resolution from verified active memberships only.
- Never fabricate competitor/AI metrics or substitute `0` for uncalculable ROI/ROAS.

## Known Issues
- None.

## Next Actions
- Only optional P2 / external Phase 2/3 integrations remain (SWOT worksheet, AI summaries, Google/Meta Ads OAuth, email/S3 providers).

## Important Files
- `server.ts` — MongoDB connect, seed, Express + Vite bootstrap
- `server/app.ts` — Security (`helmet`, `cors`), health, `/api` & `/api/v1` mount, error handler
- `server/routes/index.ts` — Route definitions & RBAC/validation wiring
- `server/middlewares/auth.ts` — Token verification, revocation check, tenant resolver, RBAC
- `server/services/snapshotService.ts` — Role-scoped `WorkspaceSnapshot` builder
- `server/workers/seoAuditWorker.ts` — Deterministic rule-based SEO audit execution
