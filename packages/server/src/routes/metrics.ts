import { Router, Request, Response } from 'express';
import {
  getMetrics,
  getServiceOverview,
  getTimeSeriesData,
  getEvents,
} from '../database/queries.js';

const router = Router();

router.get('/metrics', (req: Request, res: Response) => {
  const metrics = getMetrics({
    service: req.query.service as string | undefined,
    name: req.query.name as string | undefined,
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });

  res.json({ data: metrics, count: metrics.length });
});

router.get('/metrics/overview', (req: Request, res: Response) => {
  const service = req.query.service as string;
  if (!service) {
    res.status(400).json({ error: 'VALIDATION_ERROR', message: 'service parameter is required' });
    return;
  }

  const now = new Date();
  const from = req.query.from as string ?? new Date(now.getTime() - 3600000).toISOString();
  const to = req.query.to as string ?? now.toISOString();

  const overview = getServiceOverview(service, from, to);
  res.json(overview);
});

router.get('/metrics/timeseries', (req: Request, res: Response) => {
  const service = req.query.service as string;
  if (!service) {
    res.status(400).json({ error: 'VALIDATION_ERROR', message: 'service parameter is required' });
    return;
  }

  const now = new Date();
  const from = req.query.from as string ?? new Date(now.getTime() - 3600000).toISOString();
  const to = req.query.to as string ?? now.toISOString();
  const bucket = req.query.bucket ? Number(req.query.bucket) : 5;

  const data = getTimeSeriesData(service, from, to, bucket);
  res.json({ data });
});

router.get('/events', (req: Request, res: Response) => {
  const events = getEvents({
    service: req.query.service as string | undefined,
    level: req.query.level as string | undefined,
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });

  res.json({ data: events, count: events.length });
});

export default router;
