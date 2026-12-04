import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/app.ts';
import { connectDatabase } from './server/config/database.ts';
import { env } from './server/config/env.ts';
import { logger } from './server/config/logger.ts';
import { seedDatabaseIfEmpty } from './server/services/seedService.ts';

async function startServer() {
  await connectDatabase(env.mongodbUri);
  await seedDatabaseIfEmpty();

  const app = createApiApp();

  if (!env.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    logger.info('MarketEdge 360 server listening', {
      url: `http://localhost:${env.port}`,
      env: env.nodeEnv,
    });
  });
}

startServer().catch((err) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
