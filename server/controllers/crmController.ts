import { Response } from 'express';
import { AuthedRequest } from '../middlewares/auth.ts';
import { crmService } from '../services/crmService.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const crmController = {
  addProperty: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await crmService.addProperty(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),

  updateProperty: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await crmService.updateProperty(
      req.auth!,
      String(req.params.propertyId),
      req.body,
      req.correlationId
    );
    res.json(snapshot);
  }),

  queryLeads: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const result = await crmService.queryLeads(req.auth!, {
      stage: typeof req.query.stage === 'string' ? req.query.stage : undefined,
      assignee: typeof req.query.assignee === 'string' ? req.query.assignee : undefined,
      sourceCampaign: typeof req.query.source === 'string' ? req.query.source : undefined,
      propertyId: typeof req.query.propertyId === 'string' ? req.query.propertyId : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      page: typeof req.query.page === 'string' ? Number(req.query.page) : undefined,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
    });
    res.json(result);
  }),

  captureLead: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await crmService.captureLead(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),

  assignLead: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await crmService.assignLead(
      req.auth!,
      String(req.params.leadId),
      req.body.assignee,
      req.correlationId
    );
    res.json(snapshot);
  }),

  logFollowup: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await crmService.logFollowup(
      req.auth!,
      String(req.params.leadId),
      req.body,
      req.correlationId
    );
    res.status(201).json(snapshot);
  }),

  updateStage: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await crmService.updateStage(
      req.auth!,
      String(req.params.leadId),
      req.body.stage,
      req.correlationId
    );
    res.json(snapshot);
  }),
};
