import { Response } from 'express';
import { AuthedRequest } from '../middlewares/auth.ts';
import { workspaceService } from '../services/workspaceService.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const workspaceController = {
  getSnapshot: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await workspaceService.getSnapshot(req.auth!);
    res.json(snapshot);
  }),

  createWorkspace: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await workspaceService.createWorkspace(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),

  updateSettings: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await workspaceService.updateSettings(req.auth!, req.body, req.correlationId);
    res.json(snapshot);
  }),
};
