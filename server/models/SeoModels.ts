import mongoose, { Schema } from 'mongoose';

const seoIssueSchema = new Schema(
  {
    id: { type: String, required: true },
    severity: { type: String, enum: ['High', 'Medium', 'Low'], required: true },
    category: { type: String, required: true },
    pageUrl: { type: String, required: true },
    description: { type: String, required: true },
    status: { type: String, enum: ['Open', 'In progress', 'Resolved', 'Ignored'], default: 'Open' },
  },
  { _id: false }
);

const targetKeywordSchema = new Schema(
  {
    id: { type: String, required: true },
    phrase: { type: String, required: true },
    targetUrl: { type: String, required: true },
    onPageStatus: { type: String, required: true },
  },
  { _id: false }
);

const websiteAuditShape = {
  id: { type: String, required: true },
  auditNumber: { type: String, required: true },
  date: { type: String, required: true },
  status: { type: String, enum: ['Completed', 'Partial', 'Queued', 'Running', 'Failed'], required: true },
  score: { type: Number, default: null },
  scoreDeltaText: { type: String, required: true },
  pagesCrawled: { type: Number, required: true },
  pagesTotal: { type: Number, required: true },
  crawlSummary: { type: String, required: true },
  historyDeltaSummary: { type: String, required: true },
  historyDeltaHighlight: { type: String, required: true },
  limitationNote: { type: String },
  issues: { type: [seoIssueSchema], default: [] },
  keywords: { type: [targetKeywordSchema], default: [] },
};

const websiteSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    domain: { type: String, required: true, lowercase: true, trim: true },
    url: { type: String, required: true, trim: true },
    status: { type: String, enum: ['Active', 'Paused', 'Archived'], default: 'Active' },
    latestAudit: { type: websiteAuditShape, required: true },
  },
  { timestamps: true }
);
websiteSchema.index({ tenantId: 1, domain: 1 });

const seoAuditSchema = new Schema(
  {
    ...websiteAuditShape,
    tenantId: { type: String, required: true, index: true },
    websiteId: { type: String, required: true, index: true },
    initiatedByUserId: { type: String },
    completedAt: { type: Date },
  },
  { timestamps: true }
);
seoAuditSchema.index({ tenantId: 1, websiteId: 1, createdAt: -1 });

export const WebsiteModel = mongoose.models.Website || mongoose.model('Website', websiteSchema);
export const SeoAuditModel = mongoose.models.SeoAudit || mongoose.model('SeoAudit', seoAuditSchema);
