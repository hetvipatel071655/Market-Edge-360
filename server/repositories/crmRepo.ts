import { LeadActivity, LeadRecord, LeadStage, PropertyRecord } from '../../src/types.ts';
import { LeadModel, PropertyModel } from '../models/CrmModels.ts';

function clean<T>(doc: Record<string, unknown>): T {
  const { _id: _id, __v: _v, createdAt: _c, updatedAt: _u, ...rest } = doc;
  return rest as unknown as T;
}

export const crmRepo = {
  async listProperties(tenantId: string): Promise<PropertyRecord[]> {
    const docs = await PropertyModel.find({ tenantId }).sort({ createdAt: 1 }).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => clean<PropertyRecord>(d));
  },

  async findPropertyById(tenantId: string, propertyId: string): Promise<PropertyRecord | null> {
    const doc = await PropertyModel.findOne({ tenantId, id: propertyId }).lean<Record<string, unknown> | null>();
    return doc ? clean<PropertyRecord>(doc) : null;
  },

  async createProperty(property: PropertyRecord): Promise<void> {
    await PropertyModel.create(property);
  },

  async updateProperty(
    tenantId: string,
    propertyId: string,
    updates: Partial<Omit<PropertyRecord, 'id' | 'tenantId'>>
  ): Promise<boolean> {
    const res = await PropertyModel.updateOne({ tenantId, id: propertyId }, { $set: updates });
    return res.matchedCount > 0;
  },

  async listLeads(tenantId: string, assigneeName?: string): Promise<LeadRecord[]> {
    const filter: Record<string, unknown> = { tenantId };
    if (assigneeName) {
      filter.assignee = assigneeName;
    }
    const docs = await LeadModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .lean<Array<Record<string, unknown>>>();
    return docs.map((d) => clean<LeadRecord>(d));
  },

  async queryLeads(
    tenantId: string,
    options: {
      forcedAssignee?: string;
      stage?: string;
      assignee?: string;
      sourceCampaign?: string;
      propertyId?: string;
      q?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<{ items: LeadRecord[]; total: number; page: number; limit: number }> {
    const filter: Record<string, unknown> = { tenantId };
    if (options.forcedAssignee) {
      filter.assignee = options.forcedAssignee;
    } else if (options.assignee && options.assignee !== 'All') {
      filter.assignee = options.assignee;
    }
    if (options.stage && options.stage !== 'All') {
      filter.stage = options.stage;
    }
    if (options.sourceCampaign && options.sourceCampaign !== 'All') {
      filter.sourceCampaign = options.sourceCampaign;
    }
    if (options.propertyId && options.propertyId !== 'All') {
      filter.propertyId = options.propertyId;
    }
    if (options.q) {
      const regex = new RegExp(options.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { phone: regex },
        { email: regex },
        { leadNumber: regex },
        { propertyLabel: regex },
        { sourceCampaign: regex },
      ];
    }

    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 25));
    const [docs, total] = await Promise.all([
      LeadModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<Array<Record<string, unknown>>>(),
      LeadModel.countDocuments(filter),
    ]);

    return {
      items: docs.map((d) => clean<LeadRecord>(d)),
      total,
      page,
      limit,
    };
  },

  async assignLead(
    tenantId: string,
    leadId: string,
    assignee: string,
    assigneeUserId: string | undefined,
    newActivity: LeadActivity
  ): Promise<void> {
    await LeadModel.updateOne(
      { tenantId, id: leadId },
      {
        $set: { assignee, assigneeUserId },
        $push: { activities: { $each: [newActivity], $position: 0 } },
      }
    );
  },

  async flagLeadsForReassignment(tenantId: string, memberName: string, actorName: string): Promise<number> {
    const res = await LeadModel.updateMany(
      { tenantId, assignee: memberName, stage: { $nin: ['Converted', 'Lost'] } },
      {
        $push: {
          activities: {
            $each: [
              {
                id: `act-${Date.now()}`,
                title: `Assignee ${memberName} deactivated — reassignment required`,
                meta: `Flagged by ${actorName}`,
                badgeLabel: 'System',
                badgeVariant: 'warning',
              },
            ],
            $position: 0,
          },
        },
      }
    );
    return res.modifiedCount;
  },

  async findLeadById(tenantId: string, leadId: string): Promise<LeadRecord | null> {
    const doc = await LeadModel.findOne({ tenantId, id: leadId }).lean<Record<string, unknown> | null>();
    return doc ? clean<LeadRecord>(doc) : null;
  },

  async findPossibleDuplicate(tenantId: string, normalizedPhone: string, email: string): Promise<LeadRecord | null> {
    const all = await LeadModel.find({ tenantId }).lean<Array<Record<string, unknown>>>();
    for (const raw of all) {
      const lead = clean<LeadRecord>(raw);
      const existingPhone = lead.phone.replace(/\D/g, '').slice(-10);
      if (normalizedPhone && existingPhone === normalizedPhone) return lead;
      if (email && lead.email.toLowerCase() === email.toLowerCase()) return lead;
    }
    return null;
  },

  async createLead(lead: LeadRecord & { assigneeUserId?: string }): Promise<void> {
    await LeadModel.create(lead);
  },

  async updateLeadFollowup(
    tenantId: string,
    leadId: string,
    updates: {
      isOverdue?: boolean;
      followUpText?: string;
      activities: LeadActivity[];
    }
  ): Promise<void> {
    await LeadModel.updateOne({ tenantId, id: leadId }, { $set: updates });
  },

  async updateLeadStage(
    tenantId: string,
    leadId: string,
    stage: LeadStage,
    isOverdue: boolean,
    followUpText: string,
    newActivity: LeadActivity
  ): Promise<void> {
    await LeadModel.updateOne(
      { tenantId, id: leadId },
      {
        $set: { stage, isOverdue, followUpText },
        $push: { activities: { $each: [newActivity], $position: 0 } },
      }
    );
  },
};
