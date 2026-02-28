import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { loadConfig } from './config.js';
import { authMiddleware } from './middleware/auth.js';
import { rateLimitMiddleware } from './middleware/rateLimit.js';
import healthRouter from './routes/health.js';
import { createIngestRouter } from './routes/ingest.js';
import tracesRouter from './routes/traces.js';
import metricsRouter from './routes/metrics.js';
import { CollectorService } from './services/collector.js';
import { logger } from './utils/logger.js';

export function createApp(collector: CollectorService) {
  const config = loadConfig();
  const app = express();

  // ─── Global Middleware ───────────────────────────────────────────────
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '5mb' }));
  app.use(rateLimitMiddleware(1000, 60000));

  // ─── Request Logging ────────────────────────────────────────────────
  app.use((req, _res, next) => {
    logger.debug(`${req.method} ${req.path}`, {
      query: req.query as Record<string, unknown>,
    });
    next();
  });

  // ─── Public Routes ──────────────────────────────────────────────────
  app.use('/api', healthRouter);

  // ─── Protected Routes ───────────────────────────────────────────────
  app.use('/api', authMiddleware, createIngestRouter(collector));
  app.use('/api', authMiddleware, tracesRouter);
  app.use('/api', authMiddleware, metricsRouter);

  // ─── Error Handler ──────────────────────────────────────────────────
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      logger.error('Unhandled error', { error: err.message, stack: err.stack });
      res.status(500).json({
        error: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      });
    },
  );

  return app;
}
