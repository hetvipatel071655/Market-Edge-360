# Security Controls

- **Authentication:** Password verification via Node `crypto.scryptSync` (16-byte random salt, 64-byte key, `crypto.timingSafeEqual`). Signed HMAC-SHA256 bearer tokens (`JWT`/session token) with `jti` and 12h expiry; `jti` persisted in `revoked_tokens` on sign-out.
- **Authorization & Multi-Tenancy:**
  - Every protected endpoint passes through `requireAuthAndTenant` which resolves `userId` -> active `Membership` -> `Tenant` -> `Role` -> `Plan`.
  - All repository queries explicitly include `{ tenantId }` derived from `req.auth.tenantId`, never from `req.body.tenantId`.
  - Role permissions enforced server-side (`requirePermission`) with deny-by-default.
- **HTTP Security Headers & CORS:** `helmet` security headers (configured safely for Vite dev / production SPA) and explicit `CORS` origin configuration.
- **Rate Limiting:** `express-rate-limit` on auth endpoints (`/api/auth/signin`, `/api/auth/accept-invite`, `/api/auth/demo`) and general API routes.
- **SSRF Protection:** Outbound HTTP requests (SEO audits) reject private/loopback/link-local IPs (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `localhost`, `::1`, `fc00:`, `fe80:`) and restrict protocols to `http:` / `https:`.
- **Secrets & Data Exposure:** Never log or serialize `passwordHash`, `SESSION_SECRET`, `GEMINI_API_KEY`, or `MONGODB_URI`.
- **Audit Trail:** Login, logout, failed login, invite, role change, ROI basis update, financial mutations, lead stage/assignment, and report export events are recorded in append-only `audit_logs`.
