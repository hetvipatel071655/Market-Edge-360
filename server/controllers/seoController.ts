import { Response } from 'express';
import { AuthedRequest } from '../middlewares/auth.ts';
import { seoService } from '../services/seoService.ts';
import { BadRequestError } from '../utils/appError.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const seoController = {
  addWebsite: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await seoService.addWebsite(req.auth!, req.body.url, req.correlationId);
    res.status(201).json(snapshot);
  }),

  updateWebsiteStatus: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await seoService.updateWebsiteStatus(
      req.auth!,
      String(req.params.websiteId),
      req.body.status,
      req.correlationId
    );
    res.json(snapshot);
  }),

  runAudit: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const asyncMode = req.query.async === 'true';
    const snapshot = await seoService.runAudit(
      req.auth!,
      String(req.params.websiteId),
      req.correlationId,
      asyncMode
    );
    res.status(asyncMode ? 202 : 200).json(snapshot);
  }),

  listAudits: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const result = await seoService.listAudits(req.auth!, String(req.params.websiteId));
    res.json(result);
  }),

  compareAudits: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const fromId = typeof req.query.from === 'string' ? req.query.from.trim() : '';
    const toId = typeof req.query.to === 'string' ? req.query.to.trim() : '';
    if (!fromId || !toId) {
      throw new BadRequestError('Both "from" and "to" audit IDs are required.');
    }
    const diff = await seoService.compareAudits(
      req.auth!,
      String(req.params.websiteId),
      fromId,
      toId
    );
    res.json(diff);
  }),

  updateIssueStatus: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await seoService.updateIssueStatus(
      req.auth!,
      String(req.params.websiteId),
      String(req.params.issueId),
      req.body.status,
      req.correlationId
    );
    res.json(snapshot);
  }),

  addKeyword: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await seoService.addKeyword(
      req.auth!,
      String(req.params.websiteId),
      req.body.phrase,
      req.body.targetUrl,
      req.correlationId
    );
    res.status(201).json(snapshot);
  }),

  removeKeyword: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await seoService.removeKeyword(
      req.auth!,
      String(req.params.websiteId),
      String(req.params.keywordId),
      req.correlationId
    );
    res.json(snapshot);
  }),
};
