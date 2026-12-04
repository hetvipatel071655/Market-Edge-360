import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

// In production, SESSION_SECRET must be provided explicitly so restarts do not invalidate tokens silently.
const sessionSecret = process.env.SESSION_SECRET?.trim() || (
  isProduction
    ? (() => {
        throw new Error('SESSION_SECRET environment variable is required in production.');
      })()
    : crypto.createHash('sha256').update(`marketedge360-dev-${process.cwd()}`).digest('hex')
);

export const env = {
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT || 3000),
  mongodbUri: process.env.MONGODB_URI?.trim() || 'mongodb://127.0.0.1:27017/marketedge360',
  sessionSecret,
  enableDemoAuth:
    process.env.ENABLE_DEMO_AUTH != null
      ? process.env.ENABLE_DEMO_AUTH === 'true'
      : !isProduction,
  demoUserPassword: process.env.DEMO_USER_PASSWORD?.trim() || 'MarketEdge@2026',
  corsOrigins: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
    : [],
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 300),
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
};
