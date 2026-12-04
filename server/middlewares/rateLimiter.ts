import rateLimit from 'express-rate-limit';
import { env } from '../config/env.ts';

function rateLimitResponse(message: string) {
  return {
    success: false,
    message,
    error: message,
    code: 'RATE_LIMITED',
    errors: [],
  };
}

export const apiRateLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: rateLimitResponse('Too many requests. Please wait before trying again.'),
});

export const authRateLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: rateLimitResponse('Too many authentication attempts. Please try again later.'),
});
