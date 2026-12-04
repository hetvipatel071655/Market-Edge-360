# Business Rules

## Multi-Tenancy & Access
- **BR-001:** Every business record belongs to exactly one tenant (`tenantId`). Users can only read or mutate records in workspaces where they hold an `Active` membership.
- **BR-002:** Client-supplied `tenantId` / `X-Workspace-Id` is never trusted on its own; it is always verified against the authenticated user's active memberships.
- **BR-003:** `Sales Executive` users only view leads assigned to them (plus source/property context) and cannot access admin/team mutations or financial writes.
- **BR-004:** `Client / Owner` users have read-only access to dashboards, financial summaries, and reports; internal role/invite audit logs are hidden from Client users.
- **BR-005:** Plan entitlements (`plan.maxWebsites`, `plan.maxSeats`) are enforced server-side before creating active websites or inviting seats.

## SEO & Competitors
- **BR-006:** Website and competitor URLs must be valid public `http://` or `https://` URLs; private/loopback/link-local IPs and hosts are rejected (SSRF protection).
- **BR-007:** Blocked (`401`/`403`/`5xx`), timed-out, or partial SEO crawls must be marked `Partial` or `Failed` with explicit `limitationNote` — never reported as complete or assigned fabricated scores.
- **BR-008:** Competitor metrics must carry provenance (`Observed`, `User-entered`, `Imported`, `Blocked`). Missing metrics must display `Unavailable`, never `0`.

## Campaigns, Budget & ROI/ROAS
- **BR-009:** `plannedBudget >= 0`, `attributedRevenue >= 0` (or `null`), and each `expense.amount > 0`.
- **BR-010:** Variance = `actualSpend - plannedBudget` (overspending is permitted and surfaced as positive variance).
- **BR-011:** ROI = `(attributedRevenue - selectedCostBasis) / selectedCostBasis * 100`. When `selectedCostBasis <= 0` or revenue is `null`, ROI is `Not calculable` (never `Infinity` or `0%`).
- **BR-012:** ROAS = `adAttributedRevenue / adSpend`. When `adSpend <= 0`, attributed revenue is `null`, or attribution is `Unverified`, ROAS is `Not calculable`.

## Real-Estate CRM
- **BR-013:** New leads cannot be linked to `Inactive` (archived) properties; historical leads retain links to archived properties.
- **BR-014:** Missing lead source defaults to `Unknown` (never silently omitted).
- **BR-015:** Possible duplicate leads (matching normalized 10-digit phone or email within the same tenant) are flagged (`possibleDuplicateOf`) and never silently merged.
- **BR-016:** Moving a lead to `Converted` or `Lost` clears overdue status and records a stage-change activity + audit log entry.
