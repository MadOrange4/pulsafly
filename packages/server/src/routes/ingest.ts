import { Router, Request, Response } from 'express';
import { validate } from '../middleware/validation.js';
import { IngestPayloadSchema, CollectorService } from '../services/collector.js';
import { logger } from '../utils/logger.js';

export function createIngestRouter(collector: CollectorService): Router {
  const router = Router();

  router.post('/ingest', validate(IngestPayloadSchema), async (req: Request, res: Response) => {
    try {
      const result = await collector.ingest(req.body);
      res.status(202).json({
        status: 'accepted',
        ...result,
      });
    } catch (err) {
      logger.error('Ingestion failed', { error: String(err) });
      res.status(500).json({
        error: 'INGESTION_ERROR',
        message: 'Failed to ingest telemetry data',
      });
    }
  });

  router.get('/ingest/stats', (_req: Request, res: Response) => {
    res.json(collector.getBufferStats());
  });

  return router;
}
