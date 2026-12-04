import mongoose, { Schema } from 'mongoose';

const propertySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ['Residential', 'Commercial'], required: true },
    unitSpec: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    status: { type: String, enum: ['Available', 'Reserved', 'Sold', 'Inactive'], default: 'Available' },
    unitsOpen: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);
propertySchema.index({ tenantId: 1, status: 1 });

const leadActivitySchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    meta: { type: String, required: true },
    badgeLabel: { type: String, enum: ['Overdue', 'Logged', 'System', 'Scheduled'], required: true },
    badgeVariant: { type: String, enum: ['error', 'success', 'neutral', 'warning'], required: true },
    isOverdue: { type: Boolean, default: false },
  },
  { _id: false }
);

const leadSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    leadNumber: { type: String, required: true },
    tenantId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: 'Not provided', trim: true },
    propertyId: { type: String, default: '' },
    propertyLabel: { type: String, default: 'General Inquiry' },
    sourceCampaign: { type: String, default: 'Unknown' },
    campaignId: { type: String },
    assignee: { type: String, required: true },
    assigneeUserId: { type: String },
    stage: {
      type: String,
      enum: ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'],
      default: 'New',
    },
    followUpText: { type: String, required: true },
    isOverdue: { type: Boolean, default: false },
    possibleDuplicateOf: { type: String },
    activities: { type: [leadActivitySchema], default: [] },
  },
  { timestamps: true }
);
leadSchema.index({ tenantId: 1, stage: 1 });
leadSchema.index({ tenantId: 1, phone: 1 });
leadSchema.index({ tenantId: 1, assignee: 1 });

export const PropertyModel = mongoose.models.Property || mongoose.model('Property', propertySchema);
export const LeadModel = mongoose.models.Lead || mongoose.model('Lead', leadSchema);
