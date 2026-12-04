import { CampaignExpense, CampaignRecord } from '../../src/types.ts';
import { CampaignModel } from '../models/CampaignModel.ts';

function cleanCampaign(doc: Record<string, unknown>): CampaignRecord {
  const { _id: _id, __v: _v, createdAt: _c, updatedAt: _u, ...rest } = doc;
  return rest as unknown as CampaignRecord;
}

export const campaignRepo = {
  async listCampaigns(
    tenantId: string,
    filters?: { channel?: string; status?: string; q?: string }
  ): Promise<CampaignRecord[]> {
    const query: Record<string, unknown> = { tenantId };
    if (filters?.channel && filters.channel !== 'All') {
      query.channel = filters.channel;
    }
    if (filters?.status && filters.status !== 'All') {
      query.status = filters.status;
    }
    if (filters?.q) {
      const regex = new RegExp(filters.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { channel: regex }, { code: regex }];
    }
    const docs = await CampaignModel.find(query).sort({ createdAt: 1 }).lean<Array<Record<string, unknown>>>();
    return docs.map(cleanCampaign);
  },

  async findCampaignById(tenantId: string, campaignId: string): Promise<CampaignRecord | null> {
    const doc = await CampaignModel.findOne({ tenantId, id: campaignId }).lean<Record<string, unknown> | null>();
    return doc ? cleanCampaign(doc) : null;
  },

  async createCampaign(campaign: CampaignRecord): Promise<void> {
    await CampaignModel.create(campaign);
  },

  async prependExpense(
    tenantId: string,
    campaignId: string,
    expense: CampaignExpense & { recordedByUserId?: string }
  ): Promise<boolean> {
    const res = await CampaignModel.updateOne(
      { tenantId, id: campaignId },
      { $push: { expenses: { $each: [expense], $position: 0 } } }
    );
    return res.matchedCount > 0;
  },

  async updateCampaignRevenue(
    tenantId: string,
    campaignId: string,
    updates: {
      attributedRevenue: number | null;
      adAttributedRevenue: number | null;
      attributionStatus: 'Verified' | 'Unverified' | 'Pending';
      attributionNotes: string;
    }
  ): Promise<boolean> {
    const res = await CampaignModel.updateOne({ tenantId, id: campaignId }, { $set: updates });
    return res.matchedCount > 0;
  },
};
