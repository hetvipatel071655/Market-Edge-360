# MarketEdge 360 — Project Context

- **Project name:** MarketEdge 360
- **Project purpose:** Multi-tenant SaaS web application centralizing website SEO diagnostics, competitor intelligence, campaign budget/ROI/ROAS tracking, and real-estate property & lead CRM in one workspace.
- **Target users:** Digital marketing agencies, business owners/clients, SEO/marketing executives, real-estate sales executives, and platform administrators (initial pilot assumption: India / Nashik, INR, Asia/Kolkata IST).
- **Core modules:**
  1. Identity, Workspace/Tenant, RBAC & Audit Logging
  2. SEO & Website Audits (deterministic rule-based checks, history, issues, target keywords)
  3. Competitor Intelligence (competitors, comparison sets, public signals + manual observations with provenance)
  4. Campaigns, Budget & ROI/ROAS (planned budget, actual expenses, attributed revenue, variance, ROI/ROAS)
  5. Real-Estate CRM (properties, leads, source attribution, assignments, pipeline stages, follow-up activities, funnel metrics)
  6. Overview Dashboard & Reports/Exports
- **Technology stack:** MERN — MongoDB, Express.js, React.js (Vite + TypeScript), Node.js (`tsx`).
- **Backend architecture:** Modular monolith in TypeScript (`server.ts` + `server/` modules: `config`, `models`, `repositories`, `services`, `controllers`, `routes`, `middlewares`, `validators`, `workers`), with an async in-process/worker pipeline for SEO audits.
- **Database:** MongoDB (shared database + shared collections; platform collections vs tenant-scoped collections carrying `tenantId`).
- **Authentication strategy:** Password hashing (`scrypt`) + signed session/JWT tokens (`Authorization: Bearer <token>`) with token revocation on sign-out.
- **Authorization strategy:** Server-side Tenant Context Resolver (`User -> Active Membership -> Tenant -> Role -> Plan`) + RBAC permission map + object-level `tenantId` scoping in repositories. Never trust client-supplied `tenantId` without membership verification.
- **Important integrations:** Optional/deferred in MVP (`GEMINI_API_KEY`, external Google/Meta Ads, email provider, cloud storage). Core MVP runs deterministically without external AI/API dependencies; only outbound public HTTP(S) fetch (with SSRF protections) is used for live SEO checks.
- **Current implementation status:** Production-oriented MERN modular monolith implemented in `server.ts` and `server/` backed by MongoDB, with unit & integration tests passing and full frontend (`src/`) compatibility.
- **Current development phase:** Phase 1 (MVP) complete; ready for Phase 2/P1 enhancements.
- **Important constraints:**
  - Preserve frontend API compatibility (`src/lib/api.ts`, `src/types.ts`).
  - Zero cross-tenant data exposure (`NFR-PRIV-02`).
  - Never fabricate private competitor metrics or substitute zero for missing ROI/ROAS inputs.
  - Rule-based SEO/recommendations must not be labeled as AI-generated in MVP.
