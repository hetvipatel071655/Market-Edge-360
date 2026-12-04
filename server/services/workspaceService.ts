import { AuthContext } from '../middlewares/auth.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { ConflictError } from '../utils/appError.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

export const workspaceService = {
  async getSnapshot(auth: AuthContext) {
    return buildWorkspaceSnapshot(auth.user, auth.tenant.id, auth.role);
  },

  async createWorkspace(
    auth: AuthContext,
    payload: {
      name: string;
      currency: string;
      timezone: string;
      roiCostBasis: 'total_marketing_cost' | 'ad_spend_only';
    },
    correlationId?: string
  ) {
    const baseSlug = payload.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 24);
    const id = baseSlug ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : `ws-${Date.now()}`;
    const existing = await platformRepo.findTenantById(id);
    if (existing) {
      throw new ConflictError('A workspace with a conflicting identifier already exists. Retry.');
    }

    const total = await platformRepo.countTenants();
    const tenantCode = `TN-${String(42 + total + 1).padStart(3, '0')}`;

    await platformRepo.createTenant({
      id,
      tenantCode,
      name: payload.name,
      currency: payload.currency,
      timezone: payload.timezone,
      roiCostBasis: payload.roiCostBasis,
      plan: { name: 'Growth SaaS Plan', maxWebsites: 5, maxSeats: 10 },
      dateRangeLabel: 'Current Month',
      status: 'Active',
      sequences: { audit: 100, lead: 100, campaign: 100 },
      funnelBaseline: {
        New: 0,
        Contacted: 0,
        Qualified: 0,
        Converted: 0,
        Lost: 0,
        overdueCount: 0,
        compliancePct: 100,
      },
    });

    await platformRepo.createMembership({
      id: `mem-${Date.now()}`,
      tenantId: id,
      userId: auth.user.id,
      name: auth.user.name,
      email: auth.user.email,
      role: 'Workspace Admin',
      moduleAccess: 'Full workspace, RBAC, exports',
      status: 'Active',
    });

    await platformRepo.appendAuditLog(
      id,
      auth.user.name,
      'Workspace created',
      `${payload.name} (${tenantCode})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, id, 'Workspace Admin');
  },

  async updateSettings(
    auth: AuthContext,
    payload: { roiCostBasis?: 'total_marketing_cost' | 'ad_spend_only'; dateRangeLabel?: string },
    correlationId?: string
  ) {
    const updates: { roiCostBasis?: 'total_marketing_cost' | 'ad_spend_only'; dateRangeLabel?: string } = {};

    if (payload.roiCostBasis) {
      const prev = auth.tenant.roiCostBasis;
      updates.roiCostBasis = payload.roiCostBasis;
      if (prev !== payload.roiCostBasis) {
        await platformRepo.appendAuditLog(
          auth.tenant.id,
          auth.user.name,
          'ROI cost basis updated',
          `${prev === 'total_marketing_cost' ? 'Total marketing cost' : 'Ad spend only'} → ${
            payload.roiCostBasis === 'total_marketing_cost' ? 'Total marketing cost' : 'Ad spend only'
          }`,
          auth.user.id,
          correlationId
        );
      }
    }

    if (payload.dateRangeLabel) {
      updates.dateRangeLabel = payload.dateRangeLabel;
    }

    if (Object.keys(updates).length > 0) {
      await platformRepo.updateTenantSettings(auth.tenant.id, updates);
    }

    return buildWorkspaceSnapshot(auth.user, auth.tenant.id, auth.role);
  },
};
