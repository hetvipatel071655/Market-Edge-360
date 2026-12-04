import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { logger } from '../config/logger.ts';
import { AppError } from '../utils/appError.ts';
import { RequestWithContext } from './requestContext.ts';

export function notFoundApiHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
    errors: [],
  });
}

export function errorHandlerMiddleware(
  err: unknown,
  req: RequestWithContext,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: err.message,
      code: err.code,
      errors: err.errors,
    });
    return;
  }

  // Handle malformed JSON payloads safely
  if (err instanceof SyntaxError && 'body' in err) {
    const message = 'Malformed JSON request body.';
    res.status(400).json({
      success: false,
      message,
      error: message,
      code: 'BAD_REQUEST',
      errors: [],
    });
    return;
  }

  // Handle MongoDB duplicate key errors cleanly without leaking internal index names
  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
    const message = 'A conflicting record with that unique value already exists.';
    res.status(409).json({
      success: false,
      message,
      error: message,
      code: 'CONFLICT',
      errors: [],
    });
    return;
  }

  logger.error('Unhandled server error', {
    correlationId: req.correlationId,
    method: req.method,
    path: req.originalUrl,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    errorMessage: err instanceof Error ? err.message : String(err),
  });

  const safeMessage = env.isProduction
    ? 'An unexpected internal error occurred.'
    : err instanceof Error
      ? err.message
      : 'Internal server error.';

  res.status(500).json({
    success: false,
    message: safeMessage,
    error: safeMessage,
    code: 'INTERNAL_ERROR',
    errors: [],
  });
}
