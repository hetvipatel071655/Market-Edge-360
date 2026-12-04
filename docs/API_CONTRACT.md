# API Contract

Base paths: `/api/...` (primary for existing frontend `src/lib/api.ts`) and `/api/v1/...` (versioned alias).
All protected routes require `Authorization: Bearer <token>` and resolve active tenant via `X-Workspace-Id` header (or user's primary active membership).

Standard Error Envelope (compatible with both Master Prompt and frontend `data.error`):
```json
{
  "success": false,
  "message": "Human-readable message",
  "error": "Human-readable message",
  "code": "ERROR_CODE",
  "errors": []
}
```

## Health & Auth
- `GET /api/health` — Public. Returns `{ status: "ok", db: "connected" | "disconnected", service: "MarketEdge 360 API" }`.
- `POST /api/auth/demo` — Public (gated by `ENABLE_DEMO_AUTH`, enabled in dev). Returns `{ token, snapshot }`.
- `POST /api/auth/signin` — Public. Body: `{ email, password }`. Verifies `scrypt` hash. Returns `{ token, snapshot }`. `401` on invalid credentials.
- `POST /api/auth/accept-invite` — Public. Body: `{ inviteToken, password }`. Validates token & password (`>= 12` chars), activates membership, returns `{ token, snapshot }`.
- `POST /api/auth/signout` — Protected. Revokes JWT `jti`, writes audit log, returns `{ ok: true }`.

## Workspace & Settings
- `GET /api/workspace` — Protected (all active roles). Returns role-filtered `WorkspaceSnapshot`.
- `PATCH /api/workspace/settings` — Protected (`admin_manage`). Body: `{ roiCostBasis?, dateRangeLabel? }`. Returns `WorkspaceSnapshot`.

## SEO & Websites
- `POST /api/websites` — Protected (`seo_write`, checks `plan.maxWebsites`). Body: `{ url }`. Validates public HTTP(S) URL. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/websites/:websiteId/audit` — Protected (`seo_write`). Triggers/queues deterministic SEO audit (`Queued`/`Running` -> `Completed`/`Partial`/`Failed`). Returns `WorkspaceSnapshot`.
- `PATCH /api/websites/:websiteId/issues/:issueId` — Protected (`seo_write`). Body: `{ status: 'Open' | 'In progress' | 'Resolved' | 'Ignored' }`. Returns `WorkspaceSnapshot`.
- `POST /api/websites/:websiteId/keywords` — Protected (`seo_write`). Body: `{ phrase, targetUrl }`. Returns `201` + `WorkspaceSnapshot`.

## Competitor Intelligence
- `POST /api/competitors` — Protected (`competitor_write`). Body: `{ domain, onPageScore?, activeAdsLabel?, crawlBlocked? }`. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/competitors/observations` — Protected (`competitor_write`). Body: `{ title, note }`. Sets provenance `User-entered`. Returns `201` + `WorkspaceSnapshot`.

## Campaigns & ROI
- `POST /api/campaigns` — Protected (`campaign_write`). Body: `{ name, channel, plannedBudget, attributedRevenue?, startDate?, endDate? }`. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/campaigns/:campaignId/expenses` — Protected (`campaign_write`). Body: `{ category, amount, isAdSpend? }`. Returns `201` + `WorkspaceSnapshot`.

## Real-Estate CRM
- `POST /api/properties` — Protected (`crm_write`). Body: `{ name, category, unitSpec, location, status, unitsOpen }`. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/leads` — Protected (`crm_write`). Body: `{ name, phone, email?, propertyId?, sourceCampaign?, assignee? }`. Rejects inactive properties, flags duplicate phone/email, returns `201` + `WorkspaceSnapshot`.
- `POST /api/leads/:leadId/followups` — Protected (`crm_write`). Body: `{ title, notes?, resolveOverdue? }`. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/leads/:leadId/stage` — Protected (`crm_write`). Body: `{ stage: 'New' | 'Contacted' | 'Qualified' | 'Converted' | 'Lost' }`. Returns `WorkspaceSnapshot`.

## Reports & Team
- `POST /api/reports` — Protected (`export_report`). Body: `{ title?, scope? }`. Generates report with automatic data caveats. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/reports/export-log` — Protected (`export_report`). Body: `{ summary }`. Appends sensitive export audit log. Returns `WorkspaceSnapshot`.
- `POST /api/team/invite` — Protected (`admin_manage`, checks `plan.maxSeats`). Body: `{ name, email, role }`. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/team/:memberId/role` — Protected (`admin_manage`). Body: `{ role }`. Updates membership role & audit log. Returns `WorkspaceSnapshot`.
