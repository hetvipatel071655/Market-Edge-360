# System Architecture (MERN Modular Monolith)

Derived from `MarketEdge 360 — Production-Grade Multi-Tenant SaaS Architecture v1.1`.

## System Layers

```text
React.js Web Client (src/pages -> src/lib/api.ts)
        │  HTTPS / JSON + Bearer JWT + X-Workspace-Id
        ▼
Express.js API Gateway & Edge Middleware (Helmet, CORS, Rate Limit, Request ID, JSON parser)
        │
        ▼
Auth & Tenant Context Middleware
  1. Verify JWT/session token & check revocation list
  2. Load User (must be Active)
  3. Resolve Active Membership -> Tenant -> Role -> Plan (NEVER trust client tenantId blindly)
  4. Enforce RBAC permission & plan entitlements
        │
        ▼
Routes -> Validation (Zod/validators) -> Controllers
        │
        ▼
Application Services (Business rules, ROI/ROAS, funnel math, audit logging)
        │
        ├──► Synchronous: Tenant-Aware Repositories -> MongoDB (shared DB, tenantId-scoped)
        │
        └──► Asynchronous: Background SEO Audit Worker -> Public HTTP Inspector -> MongoDB
```

## Module Boundaries

### Platform Modules
- **Identity & Membership:** Users, Tenants/Workspaces, Memberships, Invitations, Roles
- **Plan & Entitlements:** Plans (`maxWebsites`, `maxSeats`), Workspace Subscriptions
- **Audit & Admin:** Append-only `AuditLog` events, workspace localization & ROI basis settings

### Business Domain Modules (Tenant-Scoped)
- **SEO & Websites:** Websites, async `SeoAudit` jobs, `SeoIssue` remediation, `TargetKeyword`
- **Competitor Intelligence:** Competitors, Comparison Sets, Observations with provenance
- **Campaigns & ROI:** Campaigns, Planned Budgets, Expenses (`isAdSpend`), Revenue Attribution
- **Real-Estate CRM:** Properties, Leads, Follow-up Activities, Funnel Metrics
- **Reports:** Consolidated reports with data-freshness caveats & export logs

## Future / Optional Components (Not Required in MVP)
- External Redis cache (only when justified by load)
- External message broker (BullMQ/RabbitMQ) — MVP uses an in-process async job runner backed by MongoDB job state (`Queued` -> `Running` -> `Completed/Partial/Failed`) from the same modular codebase
- Object storage (S3) for PDF/property media
- Optional Phase 2/3 integrations (Google Analytics, Search Console, Meta/Google Ads, Email SMTP, Gemini AI)
