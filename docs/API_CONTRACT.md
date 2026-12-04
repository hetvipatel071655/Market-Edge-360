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
- `PATCH /api/auth/profile` — Protected (self). Body: `{ name?, title? }`. Updates permitted profile fields only. Returns `WorkspaceSnapshot`.

## Workspace & Settings
- `GET /api/workspace` — Protected (all active roles). Returns role-filtered `WorkspaceSnapshot`.
- `POST /api/workspaces` — Protected (`admin_manage`). Body: `{ name, currency?, timezone?, roiCostBasis? }`. Creates new tenant & admin membership. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/workspace/settings` — Protected (`admin_manage`). Body: `{ roiCostBasis?, dateRangeLabel? }`. Returns `WorkspaceSnapshot`.

## SEO & Websites
- `POST /api/websites` — Protected (`seo_write`, checks `plan.maxWebsites`). Body: `{ url }`. Validates public HTTP(S) URL. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/websites/:websiteId` — Protected (`seo_write`). Body: `{ status: 'Active' | 'Paused' | 'Archived' }`. Returns `WorkspaceSnapshot`.
- `POST /api/websites/:websiteId/audit` — Protected (`seo_write`). Query: `?async=true` (optional background queue returning `202`). Triggers deterministic SEO audit. Returns `WorkspaceSnapshot`.
- `GET /api/websites/:websiteId/audits` — Protected (`seo_read`). Lists historical audits for website.
- `GET /api/websites/:websiteId/audits/compare?from=<id>&to=<id>` — Protected (`seo_read`). Returns `{ resolved, newIssues, unchanged, scoreDelta }`.
- `PATCH /api/websites/:websiteId/issues/:issueId` — Protected (`seo_write`). Body: `{ status: 'Open' | 'In progress' | 'Resolved' | 'Ignored' }`. Returns `WorkspaceSnapshot`.
- `POST /api/websites/:websiteId/keywords` — Protected (`seo_write`). Body: `{ phrase, targetUrl }`. Returns `201` + `WorkspaceSnapshot`.
- `DELETE /api/websites/:websiteId/keywords/:keywordId` — Protected (`seo_write`). Removes keyword. Returns `WorkspaceSnapshot`.

## Competitor Intelligence
- `POST /api/competitors` — Protected (`competitor_write`). Body: `{ domain, onPageScore?, activeAdsLabel?, crawlBlocked? }`. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/competitors/observations` — Protected (`competitor_write`). Body: `{ title, note }`. Sets provenance `User-entered`. Returns `201` + `WorkspaceSnapshot`.

## Campaigns & ROI
- `GET /api/campaigns` — Protected (`campaign_read`). Query: `?channel=&status=&q=`. Returns filtered campaigns with computed `financials`.
- `POST /api/campaigns` — Protected (`campaign_write`). Body: `{ name, channel, plannedBudget, attributedRevenue?, startDate?, endDate? }`. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/campaigns/:campaignId/expenses` — Protected (`campaign_write`). Body: `{ category, amount, isAdSpend? }`. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/campaigns/:campaignId/revenue` — Protected (`campaign_write`). Body: `{ attributedRevenue, adAttributedRevenue?, attributionStatus?, attributionNotes? }`. Audits previous vs new value. Returns `WorkspaceSnapshot`.
- `GET /api/campaigns/:campaignId/export` — Protected (`export_report`). Returns financial summary with formulas and caveats; writes audit log.

## Real-Estate CRM
- `POST /api/properties` — Protected (`crm_write`). Body: `{ name, category, unitSpec, location, status, unitsOpen }`. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/properties/:propertyId` — Protected (`crm_write`). Updates property fields/availability. Returns `WorkspaceSnapshot`.
- `GET /api/leads` — Protected (role-scoped). Query: `?stage=&assignee=&source=&propertyId=&q=&page=&limit=`. Returns paginated leads.
- `POST /api/leads` — Protected (`crm_write`). Body: `{ name, phone, email?, propertyId?, sourceCampaign?, assignee? }`. Rejects inactive properties, flags duplicate phone/email, returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/leads/:leadId/assign` — Protected (`campaign_write`). Body: `{ assignee }`. Assigns to active member, appends activity & audit log. Returns `WorkspaceSnapshot`.
- `POST /api/leads/:leadId/followups` — Protected (`crm_write`). Body: `{ title, notes?, resolveOverdue? }`. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/leads/:leadId/stage` — Protected (`crm_write`). Body: `{ stage: 'New' | 'Contacted' | 'Qualified' | 'Converted' | 'Lost' }`. Returns `WorkspaceSnapshot`.

## Reports, Notifications & Team
- `POST /api/reports` — Protected (`export_report`). Body: `{ title?, scope? }`. Generates report with automatic data caveats. Returns `201` + `WorkspaceSnapshot`.
- `POST /api/reports/export-log` — Protected (`export_report`). Body: `{ summary }`. Appends sensitive export audit log. Returns `WorkspaceSnapshot`.
- `GET /api/reports/:reportId/export?format=csv|json` — Protected (`export_report`). Downloads CSV or JSON consolidated report; writes audit log.
- `GET /api/notifications` — Protected (role-scoped). Returns overdue/new lead alerts and SEO audit notifications.
- `POST /api/team/invite` — Protected (`admin_manage`, checks `plan.maxSeats`). Body: `{ name, email, role }`. Returns `201` + `WorkspaceSnapshot`.
- `PATCH /api/team/:memberId/role` — Protected (`admin_manage`). Body: `{ role }`. Updates membership role & audit log. Returns `WorkspaceSnapshot`.
- `PATCH /api/team/:memberId/status` — Protected (`admin_manage`). Body: `{ status: 'Active' | 'Deactivated' }`. Blocks self-deactivation, flags open leads when deactivated. Returns `WorkspaceSnapshot`.
