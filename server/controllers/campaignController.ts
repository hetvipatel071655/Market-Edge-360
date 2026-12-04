import { Response } from 'express';
import { AuthedRequest } from '../middlewares/auth.ts';
import { campaignService } from '../services/campaignService.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const campaignController = {
  listCampaigns: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const result = await campaignService.listCampaigns(req.auth!, {
      channel: typeof req.query.channel === 'string' ? req.query.channel : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json(result);
  }),

  createCampaign: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await campaignService.createCampaign(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),

  recordExpense: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await campaignService.recordExpense(
      req.auth!,
      String(req.params.campaignId),
      req.body,
      req.correlationId
    );
    res.status(201).json(snapshot);
  }),

  updateRevenue: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await campaignService.updateRevenue(
      req.auth!,
      String(req.params.campaignId),
      req.body,
      req.correlationId
    );
    res.json(snapshot);
  }),

  exportSummary: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const summary = await campaignService.exportSummary(
      req.auth!,
      String(req.params.campaignId),
      req.correlationId
    );
    res.json(summary);
  }),
};
