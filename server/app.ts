import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { isDatabaseConnected } from './config/database.ts';
import { env } from './config/env.ts';
import { errorHandlerMiddleware, notFoundApiHandler } from './middlewares/errorHandler.ts';
import { apiRateLimiter } from './middlewares/rateLimiter.ts';
import { requestContextMiddleware } from './middlewares/requestContext.ts';
import { apiRouter } from './routes/index.ts';

export function createApiApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      // Allow Vite inline scripts in development; enforce strict CSP in production
      contentSecurityPolicy: env.isProduction ? undefined : false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const corsOptions: cors.CorsOptions = {
    origin(requestOrigin, callback) {
      // Allow same-origin / server-to-server / curl requests with no Origin header
      if (!requestOrigin) {
        callback(null, true);
        return;
      }
      const normalizedOrigin = requestOrigin.replace(/\/+$/, '');
      if (env.corsOrigins.includes(normalizedOrigin)) {
        callback(null, true);
        return;
      }
      // In development/test, allow local origins when no explicit allowlist restricts them
      if (!env.isProduction && env.corsOrigins.length === 0) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Workspace-Id', 'X-Request-Id'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));
  app.use(requestContextMiddleware);

  app.get('/health', (_req: express.Request, res: express.Response) => {
    const connected = isDatabaseConnected();
    res.status(connected ? 200 : 503).json({
      success: connected,
      message: connected ? 'Backend is running' : 'Backend database connection unavailable',
    });
  });

  const healthHandler = (_req: express.Request, res: express.Response) => {
    const connected = isDatabaseConnected();
    res.status(connected ? 200 : 503).json({
      success: connected,
      status: connected ? 'ok' : 'degraded',
      db: connected ? 'connected' : 'disconnected',
      service: 'MarketEdge 360 API',
    });
  };

  app.get('/api/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  app.use('/api', apiRateLimiter, apiRouter);
  app.use('/api/v1', apiRateLimiter, apiRouter);

  app.use('/api', notFoundApiHandler);
  app.use('/api/v1', notFoundApiHandler);
  app.use(errorHandlerMiddleware);

  return app;
}
