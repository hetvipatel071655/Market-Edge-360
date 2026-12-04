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
    })
  );
  app.use(
    cors({
      origin: env.corsOrigins.length > 0 ? env.corsOrigins : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(requestContextMiddleware);

  const healthHandler = (_req: express.Request, res: express.Response) => {
    const connected = isDatabaseConnected();
    res.status(connected ? 200 : 503).json({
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
