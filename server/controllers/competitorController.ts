import { Response } from 'express';
import { AuthedRequest } from '../middlewares/auth.ts';
import { competitorService } from '../services/competitorService.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const competitorController = {
  addCompetitor: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await competitorService.addCompetitor(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),

  addObservation: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await competitorService.addObservation(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),
};
