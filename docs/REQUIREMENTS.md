# Backend Requirements (Derived from PRD v1.1)

| ID | Description | Source | Priority | Backend Impact | Status |
|---|---|---|---|---|---|
| REQ-001 | User signs in with valid credentials; invalid credentials return safe error | FR-AUTH-01 | P0 | Auth controller/service, password verification, session/JWT token | Completed |
| REQ-002 | User signs out and invalidates token/session | FR-AUTH-02 | P0 | Token revocation store / blacklist + signout route | Completed |
| REQ-003 | Server-side RBAC enforcement across 5 roles (`Platform Admin`, `Workspace Admin`, `Marketing Executive`, `Sales Executive`, `Client / Owner`) | FR-AUTH-03 | P0 | RBAC middleware + role-filtered snapshots | Completed |
| REQ-004 | Authorized admin creates/manages organization workspaces with unique code | FR-ORG-01 | P0 | Tenant model/service + unique `tenantCode` | Completed |
| REQ-005 | Strict organization/tenant scoping on all business records | FR-ORG-02 | P0 | Tenant context resolver + repository `tenantId` filter | Completed |
| REQ-006 | Admin invites, activates, deactivates, and assigns roles to users | FR-ORG-03 | P0 | Membership model, invite tokens, team routes, seat limits, audit log | Completed |
| REQ-007 | User updates permitted profile fields | FR-USER-01 | P1 | User profile PATCH endpoint | Completed |
| REQ-008 | Add, edit, archive, and view workspace websites with valid HTTP/HTTPS URL & plan limits | FR-SEO-01 | P0 | Website model/repo/service + SSRF URL validation + plan check | Completed |
| REQ-009 | Start SEO audit with `Queued`/`Running`/`Completed`/`Partial`/`Failed` status | FR-SEO-02 | P0 | Audit job runner/worker + `SeoAudit` model + audit history | Completed |
| REQ-010 | Inspect accessible public pages for title, meta description, H1 headings, image alt text | FR-SEO-03 | P0 | Deterministic HTML inspector (`seoEngine`) | Completed |
| REQ-011 | Record technical checks (HTTP status, redirects, HTTPS, crawl errors/blocks) | FR-SEO-04 | P0 | HTTP fetcher with timeout, redirect & block handling | Completed |
| REQ-012 | Produce explainable, reproducible rule-based SEO score with method & date | FR-SEO-05 | P0 | Weighted rule scoring engine | Completed |
| REQ-013 | Group SEO issues by category/severity and update remediation status | FR-SEO-06 | P0 | Issue subdocuments/collection + status PATCH endpoint | Completed |
| REQ-014 | Compare historical audits (resolved, new, unchanged issues) | FR-SEO-07 | P1 | Audit history comparison query | Completed |
| REQ-015 | Maintain target keywords and notes per website | FR-SEO-08 | P1 | Keyword add/edit/archive endpoints | Completed |
| REQ-016 | Export SEO audit report with scope, date, score, findings, limitations | FR-SEO-09 | P1 | Report generation/export logging | Completed |
| REQ-017 | Create/maintain competitor records with valid URL and tenant scope | FR-COMP-01 | P0 | Competitor model/repo/service | Completed |
| REQ-018 | Create comparison sets with own site and competitors (reject cross-tenant) | FR-COMP-02 | P0 | Comparison set scoping & validation | Completed |
| REQ-019 | Collect supported public website signals with URL, timestamp, blocked/unavailable state | FR-COMP-03 | P0 | Public HTTP check + explicit `Blocked`/`Unavailable` flags | Completed |
| REQ-020 | Enter manual competitor observations labelled `User-entered` with date & note | FR-COMP-04 | P0 | Observation model/service | Completed |
| REQ-021 | Compare available metrics; missing values stay `Unavailable`, never zero | FR-COMP-05 | P0 | Comparison serializer & null handling | Completed |
| REQ-022 | Show provenance (`Observed`, `User-entered`, `Imported`, `Blocked`, `Calculated`) | FR-COMP-06 | P0 | Enum-enforced provenance field | Completed |
| REQ-023 | Export competitor comparison report | FR-COMP-07 | P1 | Export endpoint / audit log | Pending |
| REQ-024 | Structured SWOT worksheet | FR-COMP-08 | P2 | Deferred post-MVP | Pending |
| REQ-025 | Create campaign with objective/name, dates, channels, validation (`endDate >= startDate`) | FR-CAMP-01 | P0 | Campaign model/validator/service | Completed |
| REQ-026 | Set total and channel-level planned budget (non-negative) | FR-BUD-01 | P0 | Campaign budget validation | Completed |
| REQ-027 | Record actual expenses by date, channel, category (`amount > 0`, creator linked) | FR-BUD-02 | P0 | Expense subdocument/model + creator tracking | Completed |
| REQ-028 | Calculate planned vs actual spend and variance (`actual - planned`) | FR-BUD-03 | P0 | Deterministic financial calculation service | Completed |
| REQ-029 | Record attributed revenue, source, and attribution verification status | FR-ROI-01 | P0 | Campaign attribution fields + duplicate check | Completed |
| REQ-030 | Calculate ROI `(revenue - costBasis) / costBasis * 100` handling zero cost safely | FR-ROI-02 | P0 | Financial calculator + `Not calculable` guard | Completed |
| REQ-031 | Calculate ROAS `adRevenue / adSpend` handling zero spend safely | FR-ROI-03 | P0 | Financial calculator + `Not calculable` guard | Completed |
| REQ-032 | Select and display ROI cost basis (`total_marketing_cost` vs `ad_spend_only`) | FR-ROI-04 | P0 | Workspace settings PATCH + audit log | Completed |
| REQ-033 | Filter campaigns by date, channel, status | FR-CAMP-02 | P1 | Campaign query filters | Completed |
| REQ-034 | Export campaign financial summary | FR-CAMP-03 | P1 | Export logging & summary builder | Completed |
| REQ-035 | Create, view, edit, and archive properties; retain historical lead references | FR-PROP-01 | P0 | Property model/service + inactive guard on new leads | Completed |
| REQ-036 | Categorize property type (`Residential`/`Commercial`) and availability | FR-PROP-02 | P0 | Enum validation on Property | Completed |
| REQ-037 | Create lead with contact, inquiry, source (`Unknown` if omitted), optional property | FR-LEAD-01 | P0 | Lead model/service + validation | Completed |
| REQ-038 | Capture campaign/source attribution and timestamp | FR-LEAD-02 | P0 | Campaign matching & source storage | Completed |
| REQ-039 | Assign/reassign leads to sales executives with actor/timestamp audit | FR-LEAD-03 | P0 | Lead assignment endpoint + RBAC + audit log | Completed |
| REQ-040 | Move lead through configured stages; reject invalid transitions; record history | FR-LEAD-04 | P0 | Lead stage transition rules + activity log | Completed |
| REQ-041 | Create dated follow-up activities and notes; flag/resolve overdue items | FR-LEAD-05 | P0 | Follow-up activity logging & overdue count sync | Completed |
| REQ-042 | Search/filter leads by status, owner, source, property, date respecting role scope | FR-LEAD-06 | P0 | Scoped lead query endpoint | Completed |
| REQ-043 | Flag possible duplicate leads without silent merge | FR-LEAD-07 | P1 | Phone/email duplicate detection (`possibleDuplicateOf`) | Completed |
| REQ-044 | Calculate lead funnel metrics dynamically from workspace leads | FR-LEAD-08 | P0 | Funnel aggregation service | Completed |
| REQ-045 | Explainable lead priority score | FR-LEAD-09 | P2 | Deferred post-MVP | Pending |
| REQ-046 | Role-appropriate cross-module dashboard summary | FR-DASH-01/02 | P0 | Snapshot/dashboard builder scoped by role | Completed |
| REQ-047 | Generate consolidated period report with freshness and missing-data caveats | FR-REP-01 | P1 | Report service + automatic caveat detection | Completed |
| REQ-048 | Export reports with permission check and audit logging | FR-REP-02 | P1 | Export permission check + `AuditLog` entry | Completed |
| REQ-049 | In-app alerts for due follow-ups and audit completion/failure | FR-NOT-01/02 | P1 | Alert summary in workspace response | Completed |
| REQ-050 | Operational audit trail for sensitive actions & admin management | FR-ADM-01 / NFR-SEC-05 | P0 | Append-only `AuditLog` collection + admin endpoints | Completed |
| REQ-051 | ASSUMPTION: Plan entitlements (`maxWebsites`, `maxSeats`) enforced server-side via `Plan`/`Subscription` | PRD Sec 1.1 / Arch Pack | P0 | Plan & Tenant entitlement checks | Completed |
