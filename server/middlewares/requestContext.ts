import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger.ts';

export interface RequestWithContext extends Request {
  correlationId?: string;
}

export function requestContextMiddleware(req: RequestWithContext, res: Response, next: NextFunction): void {
  const correlationId =
    typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id'].trim()
      ? req.headers['x-request-id'].trim()
      : crypto.randomUUID();

  req.correlationId = correlationId;
  res.setHeader('X-Request-Id', correlationId);

  const start = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api')) {
      logger.info('HTTP request completed', {
        correlationId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Date.now() - start,
      });
    }
  });

  next();
}
