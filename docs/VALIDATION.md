# Validation Rules

All untrusted `req.body`, `req.params`, and `req.query` inputs are validated at the route/middleware boundary before reaching controllers/services.

## Key Domain Validations
- **Auth:**
  - `signin`: `email` (trimmed lowercase valid email), `password` (non-empty string)
  - `accept-invite`: `inviteToken` (non-empty string), `password` (min 12 chars)
- **Websites & SEO:**
  - `url`: valid public `http://` or `https://` URL (non-private host)
  - `issue status`: enum `['Open', 'In progress', 'Resolved', 'Ignored']`
  - `keyword`: `phrase` non-empty (max 160 chars), `targetUrl` normalized to leading `/`
- **Competitors:**
  - `domain`: valid public `http://` or `https://` URL; `onPageScore` optional integer `0..100`
  - `observation`: `title` (non-empty, max 160 chars), `note` (non-empty, max 2000 chars)
- **Campaigns & Expenses:**
  - `name`: non-empty (max 160 chars), `plannedBudget >= 0`, optional `attributedRevenue >= 0` or `null`, `endDate >= startDate` when dates provided
  - `expense`: `category` non-empty, `amount > 0`
- **Properties & Leads:**
  - `property`: `name`, `unitSpec`, `location` required; `category` in `['Residential', 'Commercial']`; `status` in `['Available', 'Reserved', 'Sold', 'Inactive']`; `unitsOpen >= 0`
  - `lead`: `name` and `phone` required; `email` optional valid email; `propertyId` must not refer to an `Inactive` property; `stage` in `['New', 'Contacted', 'Qualified', 'Converted', 'Lost']`
  - `followup`: `title` required; `notes` optional; `resolveOverdue` boolean
- **Team & Settings:**
  - `invite`: `name` required, valid `email`, `role` in `['Workspace Admin', 'Marketing Executive', 'Sales Executive', 'Client / Owner']`
  - `settings`: `roiCostBasis` in `['total_marketing_cost', 'ad_spend_only']`
