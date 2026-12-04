import { Router } from 'express';
import { authController } from '../controllers/authController.ts';
import { campaignController } from '../controllers/campaignController.ts';
import { competitorController } from '../controllers/competitorController.ts';
import { crmController } from '../controllers/crmController.ts';
import { reportController, teamController } from '../controllers/reportAndTeamController.ts';
import { seoController } from '../controllers/seoController.ts';
import { workspaceController } from '../controllers/workspaceController.ts';
import { requireAuthAndTenant, requirePermission } from '../middlewares/auth.ts';
import { authRateLimiter } from '../middlewares/rateLimiter.ts';
import { validateBody } from '../middlewares/validate.ts';
import {
  acceptInviteSchema,
  addCompetitorObservationSchema,
  addCompetitorSchema,
  addKeywordSchema,
  addPropertySchema,
  addWebsiteSchema,
  assignLeadSchema,
  captureLeadSchema,
  createCampaignSchema,
  createWorkspaceSchema,
  exportLogSchema,
  generateReportSchema,
  inviteMemberSchema,
  logFollowupSchema,
  recordExpenseSchema,
  signInSchema,
  updateCampaignRevenueSchema,
  updateIssueStatusSchema,
  updateLeadStageSchema,
  updateMemberRoleSchema,
  updateMemberStatusSchema,
  updateProfileSchema,
  updatePropertySchema,
  updateWebsiteSchema,
  updateWorkspaceSettingsSchema,
} from '../validators/schemas.ts';

export const apiRouter = Router();

// Auth & Profile routes
apiRouter.post('/auth/demo', authRateLimiter, authController.demo);
apiRouter.post('/auth/signin', authRateLimiter, validateBody(signInSchema), authController.signIn);
apiRouter.post('/auth/accept-invite', authRateLimiter, validateBody(acceptInviteSchema), authController.acceptInvite);
apiRouter.post('/auth/signout', requireAuthAndTenant, authController.signOut);
apiRouter.patch('/auth/profile', requireAuthAndTenant, validateBody(updateProfileSchema), authController.updateProfile);

// Workspace routes
apiRouter.get('/workspace', requireAuthAndTenant, workspaceController.getSnapshot);
apiRouter.post(
  '/workspaces',
  requireAuthAndTenant,
  requirePermission('admin_manage'),
  validateBody(createWorkspaceSchema),
  workspaceController.createWorkspace
);
apiRouter.patch(
  '/workspace/settings',
  requireAuthAndTenant,
  requirePermission('admin_manage'),
  validateBody(updateWorkspaceSettingsSchema),
  workspaceController.updateSettings
);

// SEO & Websites routes
apiRouter.post(
  '/websites',
  requireAuthAndTenant,
  requirePermission('seo_write'),
  validateBody(addWebsiteSchema),
  seoController.addWebsite
);
apiRouter.patch(
  '/websites/:websiteId',
  requireAuthAndTenant,
  requirePermission('seo_write'),
  validateBody(updateWebsiteSchema),
  seoController.updateWebsiteStatus
);
apiRouter.post(
  '/websites/:websiteId/audit',
  requireAuthAndTenant,
  requirePermission('seo_write'),
  seoController.runAudit
);
apiRouter.get(
  '/websites/:websiteId/audits',
  requireAuthAndTenant,
  requirePermission('seo_read'),
  seoController.listAudits
);
apiRouter.get(
  '/websites/:websiteId/audits/compare',
  requireAuthAndTenant,
  requirePermission('seo_read'),
  seoController.compareAudits
);
apiRouter.patch(
  '/websites/:websiteId/issues/:issueId',
  requireAuthAndTenant,
  requirePermission('seo_write'),
  validateBody(updateIssueStatusSchema),
  seoController.updateIssueStatus
);
apiRouter.post(
  '/websites/:websiteId/keywords',
  requireAuthAndTenant,
  requirePermission('seo_write'),
  validateBody(addKeywordSchema),
  seoController.addKeyword
);
apiRouter.delete(
  '/websites/:websiteId/keywords/:keywordId',
  requireAuthAndTenant,
  requirePermission('seo_write'),
  seoController.removeKeyword
);

// Competitor Intelligence routes
apiRouter.post(
  '/competitors',
  requireAuthAndTenant,
  requirePermission('competitor_write'),
  validateBody(addCompetitorSchema),
  competitorController.addCompetitor
);
apiRouter.post(
  '/competitors/observations',
  requireAuthAndTenant,
  requirePermission('competitor_write'),
  validateBody(addCompetitorObservationSchema),
  competitorController.addObservation
);

// Campaigns & ROI routes
apiRouter.get(
  '/campaigns',
  requireAuthAndTenant,
  requirePermission('campaign_read'),
  campaignController.listCampaigns
);
apiRouter.post(
  '/campaigns',
  requireAuthAndTenant,
  requirePermission('campaign_write'),
  validateBody(createCampaignSchema),
  campaignController.createCampaign
);
apiRouter.post(
  '/campaigns/:campaignId/expenses',
  requireAuthAndTenant,
  requirePermission('campaign_write'),
  validateBody(recordExpenseSchema),
  campaignController.recordExpense
);
apiRouter.patch(
  '/campaigns/:campaignId/revenue',
  requireAuthAndTenant,
  requirePermission('campaign_write'),
  validateBody(updateCampaignRevenueSchema),
  campaignController.updateRevenue
);
apiRouter.get(
  '/campaigns/:campaignId/export',
  requireAuthAndTenant,
  requirePermission('export_report'),
  campaignController.exportSummary
);

// Real-Estate CRM routes
apiRouter.post(
  '/properties',
  requireAuthAndTenant,
  requirePermission('crm_write'),
  validateBody(addPropertySchema),
  crmController.addProperty
);
apiRouter.patch(
  '/properties/:propertyId',
  requireAuthAndTenant,
  requirePermission('crm_write'),
  validateBody(updatePropertySchema),
  crmController.updateProperty
);
apiRouter.get(
  '/leads',
  requireAuthAndTenant,
  crmController.queryLeads
);
apiRouter.post(
  '/leads',
  requireAuthAndTenant,
  requirePermission('crm_write'),
  validateBody(captureLeadSchema),
  crmController.captureLead
);
apiRouter.patch(
  '/leads/:leadId/assign',
  requireAuthAndTenant,
  requirePermission('campaign_write'),
  validateBody(assignLeadSchema),
  crmController.assignLead
);
apiRouter.post(
  '/leads/:leadId/followups',
  requireAuthAndTenant,
  requirePermission('crm_write'),
  validateBody(logFollowupSchema),
  crmController.logFollowup
);
apiRouter.patch(
  '/leads/:leadId/stage',
  requireAuthAndTenant,
  requirePermission('crm_write'),
  validateBody(updateLeadStageSchema),
  crmController.updateStage
);

// Reports, Exports & Notifications routes
apiRouter.post(
  '/reports',
  requireAuthAndTenant,
  requirePermission('export_report'),
  validateBody(generateReportSchema),
  reportController.generateReport
);
apiRouter.post(
  '/reports/export-log',
  requireAuthAndTenant,
  requirePermission('export_report'),
  validateBody(exportLogSchema),
  reportController.logExport
);
apiRouter.get(
  '/reports/:reportId/export',
  requireAuthAndTenant,
  requirePermission('export_report'),
  reportController.exportReport
);
apiRouter.get(
  '/notifications',
  requireAuthAndTenant,
  reportController.getNotifications
);

// Team & Roles routes
apiRouter.post(
  '/team/invite',
  requireAuthAndTenant,
  requirePermission('admin_manage'),
  validateBody(inviteMemberSchema),
  teamController.inviteMember
);
apiRouter.patch(
  '/team/:memberId/role',
  requireAuthAndTenant,
  requirePermission('admin_manage'),
  validateBody(updateMemberRoleSchema),
  teamController.updateRole
);
apiRouter.patch(
  '/team/:memberId/status',
  requireAuthAndTenant,
  requirePermission('admin_manage'),
  validateBody(updateMemberStatusSchema),
  teamController.updateStatus
);
