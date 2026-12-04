import mongoose, { Schema } from 'mongoose';

const campaignExpenseSchema = new Schema(
  {
    id: { type: String, required: true },
    date: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    recordedBy: { type: String, required: true },
    recordedByUserId: { type: String },
    amount: { type: Number, required: true, min: 0 },
    isAdSpend: { type: Boolean, default: true },
  },
  { _id: false }
);

const campaignSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true },
    tenantId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true },
    channel: { type: String, required: true, trim: true },
    status: { type: String, enum: ['Active', 'Planned', 'Completed', 'Paused'], default: 'Active' },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    plannedBudget: { type: Number, required: true, min: 0 },
    attributedRevenue: { type: Number, default: null },
    adAttributedRevenue: { type: Number, default: null },
    attributionStatus: { type: String, enum: ['Verified', 'Unverified', 'Pending'], default: 'Pending' },
    attributionNotes: { type: String, default: '' },
    conversionsCount: { type: Number, default: 0, min: 0 },
    expenses: { type: [campaignExpenseSchema], default: [] },
  },
  { timestamps: true }
);
campaignSchema.index({ tenantId: 1, status: 1, channel: 1 });

export const CampaignModel = mongoose.models.Campaign || mongoose.model('Campaign', campaignSchema);
