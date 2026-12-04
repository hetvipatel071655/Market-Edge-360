import mongoose, { Schema } from 'mongoose';

const reportSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    period: { type: String, required: true },
    scope: { type: String, required: true },
    createdBy: { type: String, required: true },
    generatedDate: { type: String, required: true },
    status: { type: String, enum: ['Generated', 'Failed'], default: 'Generated' },
    caveat: { type: String, required: true },
  },
  { timestamps: true }
);
reportSchema.index({ tenantId: 1, createdAt: -1 });

export const ReportModel = mongoose.models.Report || mongoose.model('Report', reportSchema);
