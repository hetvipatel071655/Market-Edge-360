# Changelog

## [2026-12-04]
### Added
- Created [MEMORY.md](file:///d:/MCA_40/MERNworkshop/zip/docs/MEMORY.md) working memory checkpoint.
- Added P0/P1 endpoints: `POST /api/workspaces`, `PATCH /api/auth/profile`, `PATCH /api/team/:memberId/status`, `PATCH /api/websites/:websiteId`, `GET /api/websites/:websiteId/audits`, `GET /api/websites/:websiteId/audits/compare`, `DELETE /api/websites/:websiteId/keywords/:keywordId`, `GET /api/campaigns`, `PATCH /api/campaigns/:campaignId/revenue`, `GET /api/campaigns/:campaignId/export`, `PATCH /api/properties/:propertyId`, `GET /api/leads`, `PATCH /api/leads/:leadId/assign`, `GET /api/reports/:reportId/export`, and `GET /api/notifications`.
- Created `/docs` AI context documentation (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Implemented layered MERN backend under `server/` (`config/`, `models/`, `repositories/`, `services/`, `controllers/`, `routes/`, `middlewares/`, `validators/`, `workers/`, `utils/`).
- Added MongoDB persistence with tenant-scoped indexes, atomic sequence counters, and TTL token revocation.
- Added `helmet`, `cors`, `express-rate-limit`, structured correlation-ID logging, centralized error handling, and Zod validation.
- Added unit and MongoDB integration test suites (`server/tests/unit.test.ts`, `server/tests/integration.test.ts`).

### Changed
- Migrated `server.ts` from JSON flat-file store (`server/store.ts`, removed) to MongoDB modular monolith.
- Mounted API routes at both `/api` and `/api/v1` while preserving frontend `WorkspaceSnapshot` compatibility.
- Updated `package.json` (`esbuild` `^0.28.0`, added `test` script and production backend packages) and `.env.example`.
