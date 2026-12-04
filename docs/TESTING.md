# Testing Strategy

Use Node's built-in test runner (`node --import tsx --test` or `tsx --test`) with unit + integration tests under `server/tests/`.

## Priority Test Coverage
1. **Authentication & Session:** Valid sign-in, invalid credentials safe error, sign-out token revocation, invitation acceptance.
2. **Multi-Tenant Isolation (Critical):** User from Workspace A attempting to read/mutate Workspace B via `X-Workspace-Id` or direct resource ID returns `403`/`404` with zero data leakage.
3. **RBAC Enforcement:** `Client / Owner` blocked from writes/exports; `Sales Executive` scoped to assigned leads and blocked from SEO/campaign/team mutations; `Marketing Executive` blocked from role changes.
4. **Financial Formulas (ROI / ROAS / Variance):** Positive, negative, zero-cost (`Not calculable`), missing-revenue, `total_marketing_cost` vs `ad_spend_only` basis.
5. **SEO & Competitor Rules:** SSRF private IP rejection, blocked/403 crawl marked `Partial` (not `Completed`), duplicate domain `409`, plan website/seat limits `403`.
6. **CRM Business Rules:** Inactive property rejection on new lead, duplicate phone/email flagging without merge, lead stage transitions, overdue follow-up resolution.
