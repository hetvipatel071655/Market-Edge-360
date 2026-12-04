import { LeadRecord, LeadStage, PropertyAvailability } from '../../src/types.ts';
import { AuthContext } from '../middlewares/auth.ts';
import { TenantModel } from '../models/PlatformModels.ts';
import { campaignRepo } from '../repositories/campaignRepo.ts';
import { crmRepo } from '../repositories/crmRepo.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { BadRequestError, NotFoundError } from '../utils/appError.ts';
import { nowIstTimestamp, todayIstDate } from '../utils/dates.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

export const crmService = {
  async addProperty(
    auth: AuthContext,
    payload: {
      name: string;
      category: 'Residential' | 'Commercial';
      unitSpec: string;
      location: string;
      status: PropertyAvailability;
      unitsOpen: number;
    },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    await crmRepo.createProperty({
      id: `prop-${Date.now()}`,
      tenantId,
      ...payload,
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Property added',
      `${payload.name} (${payload.category} · ${payload.location})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async updateProperty(
    auth: AuthContext,
    propertyId: string,
    updates: {
      name?: string;
      category?: 'Residential' | 'Commercial';
      unitSpec?: string;
      location?: string;
      status?: PropertyAvailability;
      unitsOpen?: number;
    },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const existing = await crmRepo.findPropertyById(tenantId, propertyId);
    if (!existing) {
      throw new NotFoundError('Property not found in this workspace.');
    }

    await crmRepo.updateProperty(tenantId, propertyId, updates);
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Property updated',
      `${updates.name || existing.name} (${updates.status || existing.status})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async queryLeads(
    auth: AuthContext,
    filters: {
      stage?: string;
      assignee?: string;
      sourceCampaign?: string;
      propertyId?: string;
      q?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const forcedAssignee = auth.role === 'Sales Executive' ? auth.user.name : undefined;
    return crmRepo.queryLeads(auth.tenant.id, {
      ...filters,
      forcedAssignee,
    });
  },

  async assignLead(
    auth: AuthContext,
    leadId: string,
    assigneeName: string,
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const lead = await crmRepo.findLeadById(tenantId, leadId);
    if (!lead) {
      throw new NotFoundError('Lead not found in this workspace.');
    }

    const members = await platformRepo.listTeamMembers(tenantId);
    const targetMember = members.find(
      (m) => m.name.toLowerCase() === assigneeName.toLowerCase() && m.status === 'Active'
    );
    if (!targetMember) {
      throw new BadRequestError('Assignee must be an active member of this workspace.');
    }

    const prevOwner = lead.assignee;
    await crmRepo.assignLead(tenantId, leadId, targetMember.name, targetMember.userId, {
      id: `act-${Date.now()}`,
      title: `Assigned: ${prevOwner} → ${targetMember.name}`,
      meta: `${nowIstTimestamp()} IST · By ${auth.user.name}`,
      badgeLabel: 'Logged',
      badgeVariant: 'success',
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Lead assigned',
      `${lead.name} (${lead.leadNumber}): ${prevOwner} → ${targetMember.name}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async captureLead(
    auth: AuthContext,
    payload: {
      name: string;
      phone: string;
      email: string;
      propertyId: string;
      sourceCampaign: string;
      assignee: string;
    },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const property = payload.propertyId
      ? await crmRepo.findPropertyById(tenantId, payload.propertyId)
      : null;

    if (property && property.status === 'Inactive') {
      throw new BadRequestError('Cannot associate new leads with an inactive/archived property.');
    }

    const normalizedPhone = payload.phone.replace(/\D/g, '').slice(-10);
    const duplicate = await crmRepo.findPossibleDuplicate(tenantId, normalizedPhone, payload.email);
    const sourceCampaign = payload.sourceCampaign?.trim() || 'Unknown';
    const assignee = payload.assignee?.trim() || auth.user.name;

    const campaigns = await campaignRepo.listCampaigns(tenantId);
    const matchedCampaign = campaigns.find(
      (c) =>
        c.name.toLowerCase().includes(sourceCampaign.toLowerCase()) ||
        c.shortName.toLowerCase().includes(sourceCampaign.toLowerCase())
    );

    const leadNumber = await platformRepo.nextSequenceNumber(tenantId, 'lead');
    const newLead: LeadRecord = {
      id: `lead-${Date.now()}`,
      leadNumber,
      tenantId,
      name: payload.name,
      phone: payload.phone,
      email: payload.email || 'Not provided',
      propertyId: property?.id ?? '',
      propertyLabel: property ? `${property.name} · ${property.unitSpec}` : 'General Inquiry',
      sourceCampaign,
      campaignId: matchedCampaign?.id,
      assignee,
      stage: 'New',
      followUpText: `Due ${todayIstDate().slice(0, 6)}`,
      isOverdue: false,
      possibleDuplicateOf: duplicate ? `${duplicate.name} (${duplicate.leadNumber})` : undefined,
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Lead captured from ${sourceCampaign}`,
          meta: `${nowIstTimestamp()} IST · Assigned to ${assignee}${
            duplicate ? ` · Flagged possible duplicate of ${duplicate.leadNumber}` : ''
          }`,
          badgeLabel: 'System',
          badgeVariant: 'neutral',
        },
      ],
    };

    await crmRepo.createLead(newLead);
    await TenantModel.updateOne({ id: tenantId }, { $inc: { 'funnelBaseline.New': 1 } });
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Lead captured',
      `${payload.name} (${leadNumber}) · ${sourceCampaign}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async logFollowup(
    auth: AuthContext,
    leadId: string,
    payload: { title: string; notes: string; resolveOverdue: boolean },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const lead = await crmRepo.findLeadById(tenantId, leadId);
    if (!lead) {
      throw new NotFoundError('Lead not found in this workspace.');
    }

    let nextOverdue = lead.isOverdue;
    let nextFollowUpText = lead.followUpText;
    let nextActivities = [...lead.activities];

    if (payload.resolveOverdue && lead.isOverdue) {
      nextOverdue = false;
      nextFollowUpText = `Logged ${todayIstDate().slice(0, 6)}`;
      nextActivities = nextActivities.map((a) =>
        a.isOverdue ? { ...a, isOverdue: false, badgeLabel: 'Logged' as const, badgeVariant: 'success' as const } : a
      );

      await TenantModel.updateOne(
        { id: tenantId },
        {
          $inc: {
            'funnelBaseline.overdueCount': -1,
            'funnelBaseline.compliancePct': 2,
          },
        }
      );
      await TenantModel.updateOne(
        { id: tenantId, 'funnelBaseline.overdueCount': { $lt: 0 } },
        { $set: { 'funnelBaseline.overdueCount': 0 } }
      );
      await TenantModel.updateOne(
        { id: tenantId, 'funnelBaseline.compliancePct': { $gt: 100 } },
        { $set: { 'funnelBaseline.compliancePct': 100 } }
      );
    }

    nextActivities.unshift({
      id: `act-${Date.now()}`,
      title: payload.title,
      meta: `${nowIstTimestamp()} IST · By ${auth.user.name}${payload.notes ? ` · ${payload.notes}` : ''}`,
      badgeLabel: 'Logged',
      badgeVariant: 'success',
    });

    await crmRepo.updateLeadFollowup(tenantId, leadId, {
      isOverdue: nextOverdue,
      followUpText: nextFollowUpText,
      activities: nextActivities,
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Follow-up logged',
      `${lead.name} (${lead.leadNumber}): ${payload.title}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async updateStage(
    auth: AuthContext,
    leadId: string,
    nextStage: LeadStage,
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const lead = await crmRepo.findLeadById(tenantId, leadId);
    if (!lead) {
      throw new NotFoundError('Lead not found in this workspace.');
    }

    const prevStage = lead.stage;
    if (prevStage !== nextStage) {
      const closing = nextStage === 'Converted' || nextStage === 'Lost';
      const clearingOverdue = closing && lead.isOverdue;
      const nextIsOverdue = closing ? false : lead.isOverdue;
      const nextFollowUpText = closing ? 'Closed' : lead.followUpText;

      const incPayload: Record<string, number> = {
        [`funnelBaseline.${prevStage}`]: -1,
        [`funnelBaseline.${nextStage}`]: 1,
      };
      if (clearingOverdue) {
        incPayload['funnelBaseline.overdueCount'] = -1;
      }

      await TenantModel.updateOne({ id: tenantId }, { $inc: incPayload });
      await TenantModel.updateOne(
        { id: tenantId, [`funnelBaseline.${prevStage}`]: { $lt: 0 } },
        { $set: { [`funnelBaseline.${prevStage}`]: 0 } }
      );
      await TenantModel.updateOne(
        { id: tenantId, 'funnelBaseline.overdueCount': { $lt: 0 } },
        { $set: { 'funnelBaseline.overdueCount': 0 } }
      );

      await crmRepo.updateLeadStage(tenantId, leadId, nextStage, nextIsOverdue, nextFollowUpText, {
        id: `act-${Date.now()}`,
        title: `Stage moved: ${prevStage} → ${nextStage}`,
        meta: `${nowIstTimestamp()} IST · By ${auth.user.name}`,
        badgeLabel: 'Logged',
        badgeVariant: 'success',
      });

      await platformRepo.appendAuditLog(
        tenantId,
        auth.user.name,
        'Lead stage changed',
        `${lead.name}: ${prevStage} → ${nextStage}`,
        auth.user.id,
        correlationId
      );
    }

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },
};
