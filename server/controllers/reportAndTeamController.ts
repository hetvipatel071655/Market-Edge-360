import { Response } from 'express';
import { AuthedRequest } from '../middlewares/auth.ts';
import { reportService } from '../services/reportService.ts';
import { teamService } from '../services/teamService.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';

export const reportController = {
  generateReport: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await reportService.generateReport(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),

  logExport: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await reportService.logExport(
      req.auth!,
      req.body.summary,
      req.correlationId
    );
    res.json(snapshot);
  }),

  exportReport: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const format = req.query.format === 'json' ? 'json' : 'csv';
    const exported = await reportService.exportReport(
      req.auth!,
      String(req.params.reportId),
      format,
      req.correlationId
    );
    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    res.send(exported.body);
  }),

  getNotifications: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const notifications = await reportService.getNotifications(req.auth!);
    res.json(notifications);
  }),
};

export const teamController = {
  inviteMember: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await teamService.inviteMember(req.auth!, req.body, req.correlationId);
    res.status(201).json(snapshot);
  }),

  updateRole: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await teamService.updateMemberRole(
      req.auth!,
      String(req.params.memberId),
      req.body.role,
      req.correlationId
    );
    res.json(snapshot);
  }),

  updateStatus: asyncHandler(async (req: AuthedRequest, res: Response) => {
    const snapshot = await teamService.updateMemberStatus(
      req.auth!,
      String(req.params.memberId),
      req.body.status,
      req.correlationId
    );
    res.json(snapshot);
  }),
};
