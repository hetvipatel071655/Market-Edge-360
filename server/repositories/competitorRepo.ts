import { CompetitorObservation, CompetitorRecord } from '../../src/types.ts';
import { CompetitorModel, CompetitorObservationModel } from '../models/CompetitorModels.ts';

function clean<T>(doc: Record<string, unknown>): T {
  const { _id: _id, __v: _v, createdAt: _c, updatedAt: _u, ...rest } = doc;
  return rest as unknown as T;
}

export const competitorRepo = {
  async listCompetitors(tenantId: string): Promise<CompetitorRecord[]> {
    const docs = await CompetitorModel.find({ tenantId }).sort({ createdAt: 1 }).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => clean<CompetitorRecord>(d));
  },

  async createCompetitor(competitor: CompetitorRecord): Promise<void> {
    await CompetitorModel.create(competitor);
  },

  async listObservations(tenantId: string): Promise<CompetitorObservation[]> {
    const docs = await CompetitorObservationModel.find({ tenantId })
      .sort({ createdAt: -1, _id: -1 })
      .lean<Array<Record<string, unknown>>>();
    return docs.map((d) => clean<CompetitorObservation>(d));
  },

  async createObservation(observation: CompetitorObservation): Promise<void> {
    await CompetitorObservationModel.create(observation);
  },
};
