import { Router, Request, Response } from 'express';
import { getTraces, getTraceById, getServices, getOperations } from '../database/queries.js';

const router = Router();

router.get('/traces', (req: Request, res: Response) => {
  const traces = getTraces({
    service: req.query.service as string | undefined,
    operation: req.query.operation as string | undefined,
    minDuration: req.query.minDuration ? Number(req.query.minDuration) : undefined,
    maxDuration: req.query.maxDuration ? Number(req.query.maxDuration) : undefined,
    error: req.query.error !== undefined ? req.query.error === 'true' : undefined,
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
    offset: req.query.offset ? Number(req.query.offset) : undefined,
  });

  res.json({
    data: traces,
    count: traces.length,
    hasMore: traces.length === (req.query.limit ? Number(req.query.limit) : 100),
  });
});

router.get('/traces/:traceId', (req: Request, res: Response) => {
  const spans = getTraceById(req.params.traceId);

  if (spans.length === 0) {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: `Trace ${req.params.traceId} not found`,
    });
    return;
  }

  // Build trace tree
  const rootSpans = spans.filter((s) => !s.parent_span_id);
  const childMap = new Map<string, typeof spans>();
  for (const span of spans) {
    if (span.parent_span_id) {
      const children = childMap.get(span.parent_span_id) ?? [];
      children.push(span);
      childMap.set(span.parent_span_id, children);
    }
  }

  res.json({
    traceId: req.params.traceId,
    spans,
    rootSpans,
    totalSpans: spans.length,
    totalDurationMs: spans.reduce((max, s) => Math.max(max, s.duration_ms), 0),
  });
});

router.get('/services', (_req: Request, res: Response) => {
  res.json({ data: getServices() });
});

router.get('/services/:service/operations', (req: Request, res: Response) => {
  res.json({ data: getOperations(req.params.service) });
});

export default router;
