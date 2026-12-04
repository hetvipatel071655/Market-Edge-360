import { env } from '../config/env.ts';
import { logger } from '../config/logger.ts';
import { CampaignModel } from '../models/CampaignModel.ts';
import { CompetitorModel, CompetitorObservationModel } from '../models/CompetitorModels.ts';
import { LeadModel, PropertyModel } from '../models/CrmModels.ts';
import { AuditLogModel, MembershipModel, TenantModel, UserModel } from '../models/PlatformModels.ts';
import { ReportModel } from '../models/ReportModel.ts';
import { SeoAuditModel, WebsiteModel } from '../models/SeoModels.ts';
import { createInitialDatabaseState } from '../seed.ts';
import { hashPassword } from '../utils/crypto.ts';

export async function seedDatabaseIfEmpty(): Promise<void> {
  const existingTenantCount = await TenantModel.countDocuments();
  if (existingTenantCount > 0) {
    return;
  }

  const state = createInitialDatabaseState();
  const defaultPasswordHash = hashPassword(env.demoUserPassword);

  await UserModel.insertMany(
    state.users.map((u) => ({
      ...u,
      passwordHash: u.passwordHash || defaultPasswordHash,
      status: 'Active',
    }))
  );

  for (const tenant of Object.values(state.tenants)) {
    await TenantModel.create({
      ...tenant.workspace,
      status: 'Active',
      sequences: {
        audit: state.auditSequence,
        lead: state.leadSequence,
        campaign: state.campaignSequence,
      },
      funnelBaseline: tenant.funnelBaseline,
    });

    if (tenant.teamMembers.length > 0) {
      await MembershipModel.insertMany(tenant.teamMembers);
    }
    if (tenant.websites.length > 0) {
      await WebsiteModel.insertMany(tenant.websites);
      await SeoAuditModel.insertMany(
        tenant.websites.map((w) => ({
          ...w.latestAudit,
          tenantId: w.tenantId,
          websiteId: w.id,
        }))
      );
    }
    if (tenant.competitors.length > 0) {
      await CompetitorModel.insertMany(tenant.competitors);
    }
    if (tenant.observations.length > 0) {
      await CompetitorObservationModel.insertMany(tenant.observations);
    }
    if (tenant.campaigns.length > 0) {
      await CampaignModel.insertMany(tenant.campaigns);
    }
    if (tenant.properties.length > 0) {
      await PropertyModel.insertMany(tenant.properties);
    }
    if (tenant.leads.length > 0) {
      await LeadModel.insertMany(tenant.leads);
    }
    if (tenant.reports.length > 0) {
      await ReportModel.insertMany(tenant.reports);
    }
    if (tenant.auditLogs.length > 0) {
      await AuditLogModel.insertMany(tenant.auditLogs);
    }
  }

  logger.info('Seeded MongoDB with initial MarketEdge 360 demo workspaces');
}
