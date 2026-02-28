import { z } from 'zod';
import { nanoid } from 'nanoid';
import { insertTrace, insertTraceBatch, insertMetric, insertMetricBatch, insertEvent } from '../database/queries.js';
import { logger } from '../utils/logger.js';
import { broadcastMetric, broadcastTrace, broadcastEvent } from '../websocket/index.js';

// ─── Validation Schemas ──────────────────────────────────────────────────────

export const SpanSchema = z.object({
  traceId: z.string().min(1),
  spanId: z.string().min(1),
  parentSpanId: z.string().nullable().optional(),
  serviceName: z.string().min(1),
  operation: z.string().min(1),
  durationMs: z.number().nonnegative(),
  statusCode: z.number().int().optional(),
  error: z.boolean().default(false),
  metadata: z.record(z.unknown()).optional(),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime(),
});

export const MetricSchema = z.object({
  serviceName: z.string().min(1),
  name: z.string().min(1),
  value: z.number(),
  type: z.enum(['counter', 'gauge', 'histogram']),
  tags: z.record(z.string()).optional(),
  timestamp: z.string().datetime(),
});

export const EventSchema = z.object({
  serviceName: z.string().min(1),
  type: z.string().min(1),
  message: z.string().min(1),
  level: z.enum(['info', 'warn', 'error', 'critical']),
  metadata: z.record(z.unknown()).optional(),
  traceId: z.string().optional(),
  timestamp: z.string().datetime(),
});

export const IngestPayloadSchema = z.object({
  spans: z.array(SpanSchema).optional(),
  metrics: z.array(MetricSchema).optional(),
  events: z.array(EventSchema).optional(),
});

export type IngestPayload = z.infer<typeof IngestPayloadSchema>;

// ─── Collector Service ───────────────────────────────────────────────────────

export class CollectorService {
  private spanBuffer: Parameters<typeof insertTrace>[0][] = [];
  private metricBuffer: Parameters<typeof insertMetric>[0][] = [];
  private flushInterval: ReturnType<typeof setInterval> | null = null;
  private readonly bufferFlushSize: number;
  private readonly bufferFlushIntervalMs: number;

  constructor(bufferFlushSize = 100, bufferFlushIntervalMs = 5000) {
    this.bufferFlushSize = bufferFlushSize;
    this.bufferFlushIntervalMs = bufferFlushIntervalMs;
  }

  start(): void {
    this.flushInterval = setInterval(() => this.flush(), this.bufferFlushIntervalMs);
    logger.info('Collector service started', {
      bufferFlushSize: this.bufferFlushSize,
      bufferFlushIntervalMs: this.bufferFlushIntervalMs,
    });
  }

  stop(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    this.flush();
    logger.info('Collector service stopped');
  }

  async ingest(payload: IngestPayload): Promise<{ spansIngested: number; metricsIngested: number; eventsIngested: number }> {
    let spansIngested = 0;
    let metricsIngested = 0;
    let eventsIngested = 0;

    if (payload.spans) {
      for (const span of payload.spans) {
        const row = {
          id: nanoid(),
          service_name: span.serviceName,
          operation: span.operation,
          duration_ms: span.durationMs,
          status_code: span.statusCode ?? null,
          error: span.error ? 1 : 0,
          parent_span_id: span.parentSpanId ?? null,
          trace_id: span.traceId,
          span_id: span.spanId,
          metadata: span.metadata ? JSON.stringify(span.metadata) : null,
          started_at: span.startedAt,
          ended_at: span.endedAt,
        };
        this.spanBuffer.push(row);
        broadcastTrace(row);
        spansIngested++;
      }
    }

    if (payload.metrics) {
      for (const metric of payload.metrics) {
        const row = {
          service_name: metric.serviceName,
          name: metric.name,
          value: metric.value,
          type: metric.type,
          tags: metric.tags ? JSON.stringify(metric.tags) : null,
          timestamp: metric.timestamp,
        };
        this.metricBuffer.push(row);
        broadcastMetric(row);
        metricsIngested++;
      }
    }

    if (payload.events) {
      for (const event of payload.events) {
        insertEvent({
          service_name: event.serviceName,
          type: event.type,
          message: event.message,
          level: event.level,
          metadata: event.metadata ? JSON.stringify(event.metadata) : null,
          trace_id: event.traceId ?? null,
          timestamp: event.timestamp,
        });
        broadcastEvent(event);
        eventsIngested++;
      }
    }

    // Flush if buffer exceeds threshold
    if (this.spanBuffer.length >= this.bufferFlushSize || this.metricBuffer.length >= this.bufferFlushSize) {
      this.flush();
    }

    logger.debug('Ingested telemetry data', { spansIngested, metricsIngested, eventsIngested });
    return { spansIngested, metricsIngested, eventsIngested };
  }

  flush(): void {
    if (this.spanBuffer.length > 0) {
      const spans = [...this.spanBuffer];
      this.spanBuffer = [];
      try {
        insertTraceBatch(spans);
        logger.debug(`Flushed ${spans.length} spans to database`);
      } catch (err) {
        logger.error('Failed to flush spans', { error: String(err) });
        // Re-add to buffer for retry
        this.spanBuffer.unshift(...spans);
      }
    }

    if (this.metricBuffer.length > 0) {
      const metrics = [...this.metricBuffer];
      this.metricBuffer = [];
      try {
        insertMetricBatch(metrics);
        logger.debug(`Flushed ${metrics.length} metrics to database`);
      } catch (err) {
        logger.error('Failed to flush metrics', { error: String(err) });
        this.metricBuffer.unshift(...metrics);
      }
    }
  }

  getBufferStats(): { spanBufferSize: number; metricBufferSize: number } {
    return {
      spanBufferSize: this.spanBuffer.length,
      metricBufferSize: this.metricBuffer.length,
    };
  }
}
