import { CampaignRecord } from '../../src/types.ts';
import { AuthContext } from '../middlewares/auth.ts';
import { campaignRepo } from '../repositories/campaignRepo.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { NotFoundError } from '../utils/appError.ts';
import { todayIstDate } from '../utils/dates.ts';
import { calculateCampaignFinancials } from '../utils/financials.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

export const campaignService = {
  async listCampaigns(
    auth: AuthContext,
    filters: { channel?: string; status?: string; q?: string }
  ) {
    const items = await campaignRepo.listCampaigns(auth.tenant.id, filters);
    return {
      costBasis: auth.tenant.roiCostBasis,
      campaigns: items.map((c) => ({
        ...c,
        financials: calculateCampaignFinancials(c, auth.tenant.roiCostBasis),
      })),
    };
  },
  async createCampaign(
    auth: AuthContext,
    payload: {
      name: string;
      channel: string;
      plannedBudget: number;
      attributedRevenue: number | null;
      startDate?: string;
      endDate?: string;
    },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const isAdChannel = payload.channel === 'Meta Ads' || payload.channel === 'Google Ads';
    const code = await platformRepo.nextSequenceNumber(tenantId, 'campaign');

    const newCampaign: CampaignRecord = {
      id: `cmp-${Date.now()}`,
      code,
      tenantId,
      name: payload.name,
      shortName: payload.name.length > 26 ? `${payload.name.slice(0, 24)}…` : payload.name,
      channel: payload.channel,
      status: 'Active',
      startDate: payload.startDate || todayIstDate(),
      endDate: payload.endDate || '31 Dec 2026',
      plannedBudget: payload.plannedBudget,
      attributedRevenue: payload.attributedRevenue,
      adAttributedRevenue: isAdChannel ? payload.attributedRevenue : 0,
      attributionStatus:
        payload.attributedRevenue == null ? 'Pending' : isAdChannel ? 'Verified' : 'Unverified',
      attributionNotes:
        payload.attributedRevenue == null
          ? 'Pending revenue attribution'
          : isAdChannel
            ? 'CRM source-matched'
            : 'Manual entry (Unverified)',
      conversionsCount: payload.attributedRevenue != null && payload.attributedRevenue > 0 ? 1 : 0,
      expenses: [],
    };

    await campaignRepo.createCampaign(newCampaign);
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Campaign created',
      `${newCampaign.name} (${newCampaign.code}, ₹${payload.plannedBudget.toLocaleString('en-IN')})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async recordExpense(
    auth: AuthContext,
    campaignId: string,
    payload: { category: string; amount: number; isAdSpend?: boolean },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const campaign = await campaignRepo.findCampaignById(tenantId, campaignId);
    if (!campaign) {
      throw new NotFoundError('Campaign not found in this workspace.');
    }

    const isAdSpend =
      payload.isAdSpend !== false &&
      (campaign.channel === 'Meta Ads' || campaign.channel === 'Google Ads');

    await campaignRepo.prependExpense(tenantId, campaignId, {
      id: `exp-${Date.now()}`,
      date: todayIstDate(),
      category: payload.category,
      recordedBy: auth.user.name,
      recordedByUserId: auth.user.id,
      amount: payload.amount,
      isAdSpend,
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Expense recorded',
      `${campaign.shortName}: ₹${payload.amount.toLocaleString('en-IN')} (${payload.category})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async updateRevenue(
    auth: AuthContext,
    campaignId: string,
    payload: {
      attributedRevenue: number | null;
      adAttributedRevenue?: number | null;
      attributionStatus?: 'Verified' | 'Unverified' | 'Pending';
      attributionNotes?: string;
    },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const campaign = await campaignRepo.findCampaignById(tenantId, campaignId);
    if (!campaign) {
      throw new NotFoundError('Campaign not found in this workspace.');
    }

    const isAdChannel = campaign.channel === 'Meta Ads' || campaign.channel === 'Google Ads';
    const nextAdRevenue =
      payload.adAttributedRevenue !== undefined
        ? payload.adAttributedRevenue
        : isAdChannel
          ? payload.attributedRevenue
          : campaign.adAttributedRevenue;
    const nextStatus =
      payload.attributionStatus ??
      (payload.attributedRevenue == null ? 'Pending' : isAdChannel ? 'Verified' : 'Unverified');
    const nextNotes =
      payload.attributionNotes ??
      (payload.attributedRevenue == null ? 'Pending revenue attribution' : campaign.attributionNotes);

    const prevLabel = campaign.attributedRevenue != null ? `₹${campaign.attributedRevenue}` : 'Pending';
    const nextLabel = payload.attributedRevenue != null ? `₹${payload.attributedRevenue}` : 'Pending';

    await campaignRepo.updateCampaignRevenue(tenantId, campaignId, {
      attributedRevenue: payload.attributedRevenue,
      adAttributedRevenue: nextAdRevenue,
      attributionStatus: nextStatus,
      attributionNotes: nextNotes,
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Financial attribution updated',
      `${campaign.shortName}: ${prevLabel} → ${nextLabel} (${nextStatus})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async exportSummary(auth: AuthContext, campaignId: string, correlationId?: string) {
    const tenantId = auth.tenant.id;
    const campaign = await campaignRepo.findCampaignById(tenantId, campaignId);
    if (!campaign) {
      throw new NotFoundError('Campaign not found in this workspace.');
    }

    const financials = calculateCampaignFinancials(campaign, auth.tenant.roiCostBasis);
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Campaign financial exported',
      `${campaign.name} (${campaign.code})`,
      auth.user.id,
      correlationId
    );

    return {
      campaign: {
        id: campaign.id,
        code: campaign.code,
        name: campaign.name,
        channel: campaign.channel,
        plannedBudget: campaign.plannedBudget,
        attributedRevenue: campaign.attributedRevenue,
        attributionStatus: campaign.attributionStatus,
        attributionNotes: campaign.attributionNotes,
      },
      costBasis: auth.tenant.roiCostBasis,
      financials,
      formulas: {
        variance: 'actualSpend - plannedBudget',
        roi: '(attributedRevenue - selectedCostBasis) / selectedCostBasis * 100',
        roas: 'adAttributedRevenue / adSpend',
      },
    };
  },
};
