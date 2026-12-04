import mongoose, { Schema } from 'mongoose';

const competitorSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    comparisonSet: { type: String, required: true },
    domain: { type: String, required: true, trim: true },
    isOwnSite: { type: Boolean, default: false },
    onPageScore: { type: Number, default: null },
    onPageLabel: { type: String, required: true },
    httpsSchema: { type: String, required: true },
    activeAdsLabel: { type: String, required: true },
    source: { type: String, enum: ['Observed', 'User-entered', 'Imported', 'Blocked'], required: true },
    observedDate: { type: String, required: true },
  },
  { timestamps: true }
);
competitorSchema.index({ tenantId: 1, domain: 1 });

const competitorObservationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    provenance: { type: String, enum: ['User-entered', 'Observed'], required: true },
    note: { type: String, required: true },
    author: { type: String, required: true },
    date: { type: String, required: true },
  },
  { timestamps: true }
);
competitorObservationSchema.index({ tenantId: 1, createdAt: -1 });

export const CompetitorModel = mongoose.models.Competitor || mongoose.model('Competitor', competitorSchema);
export const CompetitorObservationModel =
  mongoose.models.CompetitorObservation ||
  mongoose.model('CompetitorObservation', competitorObservationSchema);
