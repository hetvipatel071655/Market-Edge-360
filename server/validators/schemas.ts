import { z } from 'zod';

export const signInSchema = z.object({
  email: z.string().trim().email('Valid work email is required.').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required.'),
});

export const acceptInviteSchema = z.object({
  inviteToken: z.string().trim().min(1, 'Invitation token is required.'),
  password: z.string().min(12, 'Password must be at least 12 characters.'),
});

export const updateWorkspaceSettingsSchema = z.object({
  roiCostBasis: z.enum(['total_marketing_cost', 'ad_spend_only']).optional(),
  dateRangeLabel: z.string().trim().min(1).max(80).optional(),
});

export const addWebsiteSchema = z.object({
  url: z.string().trim().min(1, 'Website URL is required.').max(500),
});

export const updateIssueStatusSchema = z.object({
  status: z.enum(['Open', 'In progress', 'Resolved', 'Ignored'], {
    message: 'Invalid issue status.',
  }),
});

export const addKeywordSchema = z.object({
  phrase: z.string().trim().min(1, 'Keyword phrase is required.').max(160),
  targetUrl: z.string().trim().max(300).optional().default('/'),
});

export const addCompetitorSchema = z.object({
  domain: z.string().trim().min(1, 'Competitor domain or URL is required.').max(500),
  onPageScore: z.number().finite().min(0).max(100).nullable().optional(),
  activeAdsLabel: z.string().trim().max(160).optional(),
  crawlBlocked: z.boolean().optional().default(false),
});

export const addCompetitorObservationSchema = z.object({
  title: z.string().trim().min(1, 'Observation title is required.').max(160),
  note: z.string().trim().min(1, 'Observation details are required.').max(2000),
});

export const createCampaignSchema = z.object({
  name: z.string().trim().min(1, 'Campaign name is required.').max(160),
  channel: z.string().trim().min(1).max(80).optional().default('Meta Ads'),
  plannedBudget: z.coerce.number().finite().min(0, 'Planned budget must be zero or a positive INR amount.'),
  attributedRevenue: z
    .union([z.literal(''), z.null(), z.undefined(), z.coerce.number().finite().min(0, 'Attributed revenue must be non-negative.')])
    .transform((v) => (v === '' || v == null ? null : v)),
  startDate: z.string().trim().max(40).optional(),
  endDate: z.string().trim().max(40).optional(),
});

export const recordExpenseSchema = z.object({
  category: z.string().trim().min(1, 'Expense category is required.').max(120),
  amount: z.coerce.number().finite().gt(0, 'Expense amount must be greater than ₹0.'),
  isAdSpend: z.boolean().optional(),
});

export const addPropertySchema = z.object({
  name: z.string().trim().min(1, 'Property title is required.').max(160),
  category: z.enum(['Residential', 'Commercial']).default('Residential'),
  unitSpec: z.string().trim().min(1, 'Unit configuration is required.').max(160),
  location: z.string().trim().min(1, 'Property location is required.').max(160),
  status: z.enum(['Available', 'Reserved', 'Sold', 'Inactive']).default('Available'),
  unitsOpen: z.coerce.number().int().min(0).default(1),
});

export const captureLeadSchema = z.object({
  name: z.string().trim().min(1, 'Lead name is required.').max(120),
  phone: z.string().trim().min(6, 'Contact phone is required.').max(30),
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .default('')
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Invalid lead email address.'),
  propertyId: z.string().trim().optional().default(''),
  sourceCampaign: z.string().trim().max(160).optional().default('Unknown'),
  assignee: z.string().trim().max(120).optional().default(''),
});

export const logFollowupSchema = z.object({
  title: z.string().trim().min(1, 'Follow-up activity title is required.').max(200),
  notes: z.string().trim().max(2000).optional().default(''),
  resolveOverdue: z.boolean().optional().default(true),
});

export const updateLeadStageSchema = z.object({
  stage: z.enum(['New', 'Contacted', 'Qualified', 'Converted', 'Lost'], {
    message: 'Invalid pipeline stage.',
  }),
});

export const generateReportSchema = z.object({
  title: z.string().trim().max(180).optional(),
  scope: z.string().trim().max(120).optional(),
});

export const exportLogSchema = z.object({
  summary: z.string().trim().max(240).optional(),
});

export const inviteMemberSchema = z.object({
  name: z.string().trim().min(1, 'Valid name is required.').max(120),
  email: z.string().trim().email('Valid work email is required.').transform((v) => v.toLowerCase()),
  role: z.enum(['Workspace Admin', 'Marketing Executive', 'Sales Executive', 'Client / Owner']),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['Workspace Admin', 'Marketing Executive', 'Sales Executive', 'Client / Owner'], {
    message: 'Invalid role selection.',
  }),
});

export const updateMemberStatusSchema = z.object({
  status: z.enum(['Active', 'Deactivated'], {
    message: 'Invalid membership status.',
  }),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name cannot be empty.').max(120).optional(),
    title: z.string().trim().min(1, 'Title cannot be empty.').max(120).optional(),
  })
  .refine((data) => data.name !== undefined || data.title !== undefined, {
    message: 'Provide at least one profile field to update.',
  });

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name is required.').max(120),
  currency: z.string().trim().min(3).max(10).optional().default('INR'),
  timezone: z.string().trim().min(2).max(80).optional().default('Asia/Kolkata (IST)'),
  roiCostBasis: z.enum(['total_marketing_cost', 'ad_spend_only']).optional().default('total_marketing_cost'),
});

export const updateWebsiteSchema = z.object({
  status: z.enum(['Active', 'Paused', 'Archived'], {
    message: 'Invalid website status.',
  }),
});

export const updateCampaignRevenueSchema = z.object({
  attributedRevenue: z.coerce.number().finite().min(0, 'Attributed revenue must be non-negative.').nullable(),
  adAttributedRevenue: z.coerce.number().finite().min(0).nullable().optional(),
  attributionStatus: z.enum(['Verified', 'Unverified', 'Pending']).optional(),
  attributionNotes: z.string().trim().max(500).optional(),
});

export const updatePropertySchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  category: z.enum(['Residential', 'Commercial']).optional(),
  unitSpec: z.string().trim().min(1).max(160).optional(),
  location: z.string().trim().min(1).max(160).optional(),
  status: z.enum(['Available', 'Reserved', 'Sold', 'Inactive']).optional(),
  unitsOpen: z.coerce.number().int().min(0).optional(),
});

export const assignLeadSchema = z.object({
  assignee: z.string().trim().min(1, 'Assignee name is required.').max(120),
});

