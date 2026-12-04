import { IssueStatus, TargetKeyword, WebsiteAudit, WebsiteRecord } from '../../src/types.ts';
import { SeoAuditModel, WebsiteModel } from '../models/SeoModels.ts';

function cleanWebsite(doc: Record<string, unknown>): WebsiteRecord {
  const { _id: _id, __v: _v, createdAt: _c, updatedAt: _u, ...rest } = doc;
  return rest as unknown as WebsiteRecord;
}

export const seoRepo = {
  async listWebsites(tenantId: string): Promise<WebsiteRecord[]> {
    const docs = await WebsiteModel.find({ tenantId }).sort({ createdAt: 1 }).lean<Array<Record<string, unknown>>>();
    return docs.map(cleanWebsite);
  },

  async countActiveWebsites(tenantId: string): Promise<number> {
    return WebsiteModel.countDocuments({ tenantId, status: { $ne: 'Archived' } });
  },

  async findWebsiteById(tenantId: string, websiteId: string): Promise<WebsiteRecord | null> {
    const doc = await WebsiteModel.findOne({ tenantId, id: websiteId }).lean<Record<string, unknown> | null>();
    return doc ? cleanWebsite(doc) : null;
  },

  async findActiveWebsiteByDomain(tenantId: string, domain: string): Promise<WebsiteRecord | null> {
    const doc = await WebsiteModel.findOne({
      tenantId,
      domain: domain.toLowerCase(),
      status: { $ne: 'Archived' },
    }).lean<Record<string, unknown> | null>();
    return doc ? cleanWebsite(doc) : null;
  },

  async createWebsite(website: WebsiteRecord): Promise<void> {
    await WebsiteModel.create(website);
    await SeoAuditModel.create({
      ...website.latestAudit,
      tenantId: website.tenantId,
      websiteId: website.id,
    });
  },

  async saveAuditResult(
    tenantId: string,
    websiteId: string,
    audit: WebsiteAudit,
    initiatedByUserId?: string
  ): Promise<void> {
    await WebsiteModel.updateOne(
      { tenantId, id: websiteId },
      { $set: { latestAudit: audit } }
    );
    await SeoAuditModel.updateOne(
      { tenantId, id: audit.id },
      {
        $set: {
          ...audit,
          tenantId,
          websiteId,
          initiatedByUserId,
          completedAt: ['Completed', 'Partial', 'Failed'].includes(audit.status) ? new Date() : undefined,
        },
      },
      { upsert: true }
    );
  },

  async updateIssueStatus(
    tenantId: string,
    websiteId: string,
    issueId: string,
    status: IssueStatus
  ): Promise<boolean> {
    const res = await WebsiteModel.updateOne(
      { tenantId, id: websiteId, 'latestAudit.issues.id': issueId },
      { $set: { 'latestAudit.issues.$.status': status } }
    );
    return res.matchedCount > 0;
  },

  async addKeyword(tenantId: string, websiteId: string, keyword: TargetKeyword): Promise<boolean> {
    const res = await WebsiteModel.updateOne(
      { tenantId, id: websiteId },
      { $push: { 'latestAudit.keywords': keyword } }
    );
    return res.matchedCount > 0;
  },

  async removeKeyword(tenantId: string, websiteId: string, keywordId: string): Promise<boolean> {
    const res = await WebsiteModel.updateOne(
      { tenantId, id: websiteId },
      { $pull: { 'latestAudit.keywords': { id: keywordId } } }
    );
    return res.modifiedCount > 0;
  },

  async updateWebsiteStatus(
    tenantId: string,
    websiteId: string,
    status: 'Active' | 'Paused' | 'Archived'
  ): Promise<boolean> {
    const res = await WebsiteModel.updateOne({ tenantId, id: websiteId }, { $set: { status } });
    return res.matchedCount > 0;
  },

  async findAuditById(tenantId: string, websiteId: string, auditId: string): Promise<WebsiteAudit | null> {
    const doc = await SeoAuditModel.findOne({ tenantId, websiteId, id: auditId }).lean<Record<string, unknown> | null>();
    if (!doc) return null;
    const { _id: _id, __v: _v, tenantId: _t, websiteId: _w, initiatedByUserId: _u, createdAt: _c, updatedAt: _up, completedAt: _ca, ...audit } = doc;
    return audit as unknown as WebsiteAudit;
  },

  async listAuditHistory(tenantId: string, websiteId: string): Promise<WebsiteAudit[]> {
    const docs = await SeoAuditModel.find({ tenantId, websiteId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean<Array<Record<string, unknown>>>();
    return docs.map((d) => {
      const { _id: _id, __v: _v, tenantId: _t, websiteId: _w, initiatedByUserId: _u, createdAt: _c, updatedAt: _up, completedAt: _ca, ...audit } = d;
      return audit as unknown as WebsiteAudit;
    });
  },
};
