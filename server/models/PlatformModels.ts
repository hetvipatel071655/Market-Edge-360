import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    initials: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    passwordHash: { type: String, select: false },
    status: {
      type: String,
      enum: ['Active', 'Invited', 'Deactivated'],
      default: 'Active',
    },
  },
  { timestamps: true }
);

const tenantSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    tenantCode: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    currency: { type: String, default: 'INR' },
    timezone: { type: String, default: 'Asia/Kolkata (IST)' },
    roiCostBasis: {
      type: String,
      enum: ['total_marketing_cost', 'ad_spend_only'],
      default: 'total_marketing_cost',
    },
    plan: {
      name: { type: String, required: true, default: 'Growth SaaS Plan' },
      maxWebsites: { type: Number, required: true, default: 5 },
      maxSeats: { type: Number, required: true, default: 10 },
    },
    dateRangeLabel: { type: String, default: '01 Nov – 02 Dec 2026' },
    status: { type: String, enum: ['Created', 'Active', 'Archived'], default: 'Active' },
    sequences: {
      audit: { type: Number, default: 905 },
      lead: { type: Number, default: 421 },
      campaign: { type: Number, default: 108 },
    },
    funnelBaseline: {
      New: { type: Number, default: 0 },
      Contacted: { type: Number, default: 0 },
      Qualified: { type: Number, default: 0 },
      Converted: { type: Number, default: 0 },
      Lost: { type: Number, default: 0 },
      overdueCount: { type: Number, default: 0 },
      compliancePct: { type: Number, default: 100 },
    },
  },
  { timestamps: true }
);

const membershipSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: {
      type: String,
      enum: ['Workspace Admin', 'Marketing Executive', 'Sales Executive', 'Client / Owner', 'Platform Admin'],
      required: true,
    },
    moduleAccess: { type: String, required: true },
    status: {
      type: String,
      enum: ['Active', 'Invited', 'Deactivated'],
      required: true,
    },
    inviteToken: { type: String, sparse: true, unique: true },
  },
  { timestamps: true }
);
membershipSchema.index({ tenantId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ tenantId: 1, email: 1 }, { unique: true });

const revokedTokenSchema = new Schema(
  {
    jti: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: false }
);

const auditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    timestampIst: { type: String, required: true },
    actor: { type: String, required: true },
    actorUserId: { type: String },
    action: { type: String, required: true },
    targetSummary: { type: String, required: true },
    correlationId: { type: String },
  },
  { timestamps: true }
);
auditLogSchema.index({ tenantId: 1, createdAt: -1 });

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const TenantModel = mongoose.models.Tenant || mongoose.model('Tenant', tenantSchema);
export const MembershipModel = mongoose.models.Membership || mongoose.model('Membership', membershipSchema);
export const RevokedTokenModel = mongoose.models.RevokedToken || mongoose.model('RevokedToken', revokedTokenSchema);
export const AuditLogModel = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
