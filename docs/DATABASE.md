# Database Schema Design (MongoDB)

Shared MongoDB database (`marketedge360`) with shared collections.
Platform collections store global identity/tenancy records; business collections carry `tenantId` (indexed) and are accessed strictly through tenant-aware repositories.

## 1. Platform Collections
- **`users`**: `_id`, `id` (string slug/UUID for API compatibility), `name`, `initials`, `email` (unique lowercase index), `title`, `passwordHash` (excluded from default projections), `status` (`Active` | `Invited` | `Deactivated`), `createdAt`, `updatedAt`.
- **`tenants`**: `_id`, `id` (e.g. `sahyadri`), `tenantCode` (unique, e.g. `TN-042`), `name`, `currency` (`INR`), `timezone`, `roiCostBasis` (`total_marketing_cost` | `ad_spend_only`), `plan` (`{ name, maxWebsites, maxSeats }`), `dateRangeLabel`, `status` (`Created` | `Active` | `Archived`), `sequences` (`{ audit, lead, campaign }`), `createdAt`, `updatedAt`.
- **`memberships`**: `_id`, `id`, `tenantId` (indexed), `userId` (indexed), `name`, `email`, `role`, `moduleAccess`, `status` (`Active` | `Invited` | `Deactivated`), `inviteToken` (sparse unique), `createdAt`, `updatedAt`. Compound unique index on `(tenantId, userId)`.
- **`revoked_tokens`**: `_id`, `jti` (unique), `expiresAt` (TTL index for automatic cleanup).
- **`audit_logs`**: `_id`, `id`, `tenantId` (indexed), `timestampIst`, `actor`, `actorUserId`, `action`, `targetSummary`, `correlationId`, `createdAt`. Compound index `(tenantId, createdAt: -1)`. Append-only.

## 2. Tenant-Owned Business Collections (all indexed by `tenantId`)
- **`websites`**: `id`, `tenantId`, `domain`, `url`, `status` (`Active` | `Paused` | `Archived`), `latestAudit` (embedded snapshot for fast reads), `createdAt`, `updatedAt`. Compound index `(tenantId, domain)`.
- **`seo_audits`**: `id`, `tenantId`, `websiteId`, `auditNumber`, `date`, `status` (`Queued` | `Running` | `Completed` | `Partial` | `Failed`), `score`, `scoreDeltaText`, `pagesCrawled`, `pagesTotal`, `crawlSummary`, `historyDeltaSummary`, `historyDeltaHighlight`, `limitationNote`, `issues[]`, `keywords[]`, `createdAt`, `completedAt`. Index `(tenantId, websiteId, createdAt: -1)`.
- **`competitors`**: `id`, `tenantId`, `comparisonSet`, `domain`, `isOwnSite`, `onPageScore`, `onPageLabel`, `httpsSchema`, `activeAdsLabel`, `source` (`Observed` | `User-entered` | `Imported` | `Blocked`), `observedDate`, `createdAt`.
- **`competitor_observations`**: `id`, `tenantId`, `title`, `provenance`, `note`, `author`, `date`, `createdAt`.
- **`campaigns`**: `id`, `tenantId`, `code`, `name`, `shortName`, `channel`, `status`, `startDate`, `endDate`, `plannedBudget`, `attributedRevenue`, `adAttributedRevenue`, `attributionStatus`, `attributionNotes`, `conversionsCount`, `expenses[]` (`id`, `date`, `category`, `recordedBy`, `recordedByUserId`, `amount`, `isAdSpend`), `createdAt`, `updatedAt`.
- **`properties`**: `id`, `tenantId`, `name`, `category` (`Residential` | `Commercial`), `unitSpec`, `location`, `status` (`Available` | `Reserved` | `Sold` | `Inactive`), `unitsOpen`, `createdAt`, `updatedAt`.
- **`leads`**: `id`, `tenantId`, `leadNumber`, `name`, `phone`, `email`, `propertyId`, `propertyLabel`, `sourceCampaign`, `campaignId`, `assignee`, `assigneeUserId`, `stage` (`New` | `Contacted` | `Qualified` | `Converted` | `Lost`), `followUpText`, `isOverdue`, `possibleDuplicateOf`, `activities[]`, `createdAt`, `updatedAt`. Indexes: `(tenantId, stage)`, `(tenantId, phone)`, `(tenantId, assigneeUserId)`.
- **`reports`**: `id`, `tenantId`, `title`, `period`, `scope`, `createdBy`, `generatedDate`, `status` (`Generated` | `Failed`), `caveat`, `createdAt`.

## Soft Deletion & Audit Rules
- Websites and Properties use `Archived` / `Inactive` statuses rather than hard delete so historical audits and leads keep referential context.
- Audit logs are append-only (`NFR-SEC-05`).
- Financial corrections/expenses preserve creator identity and timestamp.
