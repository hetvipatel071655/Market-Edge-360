import { Response } from 'express';
import { AuthedRequest } from '../middlewares/auth.ts';
import { RequestWithContext } from '../middlewares/requestContext.ts';
import { authService } from '../services/authService.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const authController = {
  demo: asyncHandler(async (_req: RequestWithContext, res: Response) => {
    const result = await authService.demoSignIn();
    res.json(result);
  }),

  signIn: asyncHandler(async (req: RequestWithContext, res: Response) => {
    const result = await authService.signIn(req.body.email, req.body.password, req.correlationId);
    res.json(result);
  }),

  acceptInvite: asyncHandler(async (req: RequestWithContext, res: Response) => {
    const result = await authService.acceptInvite(
      req.body.inviteToken,
      req.body.password,
      req.correlationId
    );
    res.json(result);
  }),

  signOut: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const result = await authService.signOut(req.auth!, req.correlationId);
    res.json(result);
  }),

  updateProfile: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await authService.updateProfile(req.auth!, req.body, req.correlationId);
    res.json(snapshot);
  }),
};
