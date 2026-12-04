import { FunnelCounts, UserRole, WorkspaceSnapshot } from '../../src/types.ts';
import { campaignRepo } from '../repositories/campaignRepo.ts';
import { competitorRepo } from '../repositories/competitorRepo.ts';
import { crmRepo } from '../repositories/crmRepo.ts';
import { platformRepo, TenantDoc, UserWithSecret } from '../repositories/platformRepo.ts';
import { reportRepo } from '../repositories/reportRepo.ts';
import { seoRepo } from '../repositories/seoRepo.ts';

type TenantWithFunnel = TenantDoc & { funnelBaseline?: FunnelCounts };

export async function buildWorkspaceSnapshot(
  user: UserWithSecret,
  tenantId: string,
  role: UserRole
): Promise<WorkspaceSnapshot> {
  const tenantDoc = (await platformRepo.findTenantById(tenantId)) as TenantWithFunnel | null;
  if (!tenantDoc) {
    throw new Error(`Tenant ${tenantId} not found`);
  }

  const isSalesOnly = role === 'Sales Executive';
  const isClientOnly = role === 'Client / Owner';

  const [
    availableWorkspaces,
    websites,
    competitors,
    observations,
    campaigns,
    properties,
    leads,
    reports,
    teamMembers,
    auditLogs,
  ] = await Promise.all([
    platformRepo.listAuthorizedWorkspacesForUser(user.id),
    seoRepo.listWebsites(tenantId),
    competitorRepo.listCompetitors(tenantId),
    competitorRepo.listObservations(tenantId),
    campaignRepo.listCampaigns(tenantId),
    crmRepo.listProperties(tenantId),
    crmRepo.listLeads(tenantId, isSalesOnly ? user.name : undefined),
    reportRepo.listReports(tenantId),
    platformRepo.listTeamMembers(tenantId),
    platformRepo.listAuditLogs(tenantId, isClientOnly),
  ]);

  const funnelCounts: FunnelCounts = tenantDoc.funnelBaseline ?? {
    New: 0,
    Contacted: 0,
    Qualified: 0,
    Converted: 0,
    Lost: 0,
    overdueCount: 0,
    compliancePct: 100,
  };

  return {
    workspace: {
      id: tenantDoc.id,
      tenantCode: tenantDoc.tenantCode,
      name: tenantDoc.name,
      currency: tenantDoc.currency,
      timezone: tenantDoc.timezone,
      roiCostBasis: tenantDoc.roiCostBasis,
      plan: tenantDoc.plan,
      dateRangeLabel: tenantDoc.dateRangeLabel,
    },
    availableWorkspaces,
    currentUser: {
      id: user.id,
      name: user.name,
      initials: user.initials,
      email: user.email,
      title: `${role} · IST`,
    },
    currentRole: role,
    websites,
    competitors,
    observations,
    campaigns,
    properties,
    leads,
    funnelCounts,
    reports,
    teamMembers,
    auditLogs,
  };
}
