import { ReportRecord } from '../../src/types.ts';
import { ReportModel } from '../models/ReportModel.ts';

function cleanReport(doc: Record<string, unknown>): ReportRecord {
  const { _id: _id, __v: _v, createdAt: _c, updatedAt: _u, ...rest } = doc;
  return rest as unknown as ReportRecord;
}

export const reportRepo = {
  async listReports(tenantId: string): Promise<ReportRecord[]> {
    const docs = await ReportModel.find({ tenantId })
      .sort({ createdAt: -1, _id: -1 })
      .lean<Array<Record<string, unknown>>>();
    return docs.map(cleanReport);
  },

  async findReportById(tenantId: string, reportId: string): Promise<ReportRecord | null> {
    const doc = await ReportModel.findOne({ tenantId, id: reportId }).lean<Record<string, unknown> | null>();
    return doc ? cleanReport(doc) : null;
  },

  async createReport(report: ReportRecord): Promise<void> {
    await ReportModel.create(report);
  },
};
