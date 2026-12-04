# PROJECT MEMORY

## Current State
- **Backend status:** MongoDB-backed Express modular monolith running in TypeScript (`server.ts` + `server/`).
- **Current module:** Expanding P0/P1 endpoints (`FR-ORG-01`, `FR-LEAD-03`, `FR-USER-01`, `FR-SEO-07`, `FR-CAMP-02`, `FR-REP-02`, `FR-NOT-01/02`).
- **Implementation phase:** Phase 1 MVP + Phase 2 Reporting/Operations endpoints.

## Completed
- `config/` (`env.ts`, `database.ts`, `logger.ts`) & `utils/` (`appError.ts`, `crypto.ts`, `dates.ts`, `financials.ts`, `asyncHandler.ts`)
- `models/` (`PlatformModels`, `SeoModels`, `CompetitorModels`, `CampaignModel`, `CrmModels`, `ReportModel`)
- `repositories/` (tenant-scoped MongoDB queries & atomic sequences)
- `middlewares/` (`auth.ts`, `errorHandler.ts`, `rateLimiter.ts`, `requestContext.ts`, `validate.ts`)
- Core P0 flows: Auth (`demo`, `signin`, `accept-invite`, `signout`), Workspace snapshot/settings, Websites/Audits/Issues/Keywords, Competitors/Observations, Campaigns/Expenses, Properties/Leads/Followups/Stages, Reports/Team invite & roles.
- Unit + MongoDB integration tests (`12/12` passing), `tsc --noEmit`, `vite build`.

## In Progress
- Remaining P0/P1 APIs: workspace creation, user profile update, team status toggle, website edit/archive & audit diff, campaign query/revenue/export, property edit & lead assignment/search/pagination, report CSV/JSON export, in-app notifications.

## Important Decisions
- `DEC-001`: MongoDB via Mongoose (shared DB, shared collections, `tenantId` indexed).
- `DEC-002`: Dual mount `/api` and `/api/v1`; errors include both `error` and `message` for frontend compatibility.
- `DEC-003`: Keep single-project TypeScript layout (`server.ts` + `server/`).
- `DEC-004`: Gate `/api/auth/demo` via `ENABLE_DEMO_AUTH`; seeded users use `scrypt` password hashes (`DEMO_USER_PASSWORD`).

## Important Constraints
- Never break `src/lib/api.ts` or `src/types.ts` (`WorkspaceSnapshot` contract).
- Enforce server-side `tenantId` resolution from verified active memberships only.
- Never fabricate competitor/AI metrics or substitute `0` for uncalculable ROI/ROAS.

## Known Issues
- None.

## Next Actions
1. Implement remaining P0/P1 validators, repo methods, services, controllers, and routes.
2. Add integration tests for all new endpoints and verify live server boot + HTTP checks.
3. Update `API_CONTRACT.md`, `TODO.md`, `CHANGELOG.md`, and `MEMORY.md`.

## Important Files
- `server.ts` — MongoDB connect, seed, Express + Vite bootstrap
- `server/app.ts` — Security (`helmet`, `cors`), health, `/api` & `/api/v1` mount, error handler
- `server/routes/index.ts` — Route definitions & RBAC/validation wiring
- `server/middlewares/auth.ts` — Token verification, revocation check, tenant resolver, RBAC
- `server/services/snapshotService.ts` — Role-scoped `WorkspaceSnapshot` builder
- `server/workers/seoAuditWorker.ts` — Deterministic rule-based SEO audit execution
