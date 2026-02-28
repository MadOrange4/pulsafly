import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock the database and websocket modules before importing collector
vi.mock('../src/database/queries.js', () => ({
  insertTrace: vi.fn(),
  insertTraceBatch: vi.fn(),
  insertMetric: vi.fn(),
  insertMetricBatch: vi.fn(),
  insertEvent: vi.fn(),
}));

vi.mock('../src/websocket/index.js', () => ({
  broadcastTrace: vi.fn(),
  broadcastMetric: vi.fn(),
  broadcastEvent: vi.fn(),
}));

vi.mock('nanoid', () => ({
  nanoid: () => 'test-id-123',
}));

import { CollectorService } from '../src/services/collector.js';
import { insertTraceBatch, insertMetricBatch, insertEvent } from '../src/database/queries.js';
import { broadcastTrace, broadcastMetric, broadcastEvent } from '../src/websocket/index.js';

describe('CollectorService', () => {
  let collector: CollectorService;

  beforeEach(() => {
    vi.clearAllMocks();
    collector = new CollectorService(10, 60000); // High buffer to test manual flush
  });

  afterEach(() => {
    collector.stop();
  });

  it('should ingest spans and add to buffer', async () => {
    const result = await collector.ingest({
      spans: [
        {
          traceId: 'trace-1',
          spanId: 'span-1',
          serviceName: 'test-service',
          operation: 'GET /api/users',
          durationMs: 150,
          error: false,
          startedAt: '2026-01-01T00:00:00.000Z',
          endedAt: '2026-01-01T00:00:00.150Z',
        },
      ],
    });

    expect(result.spansIngested).toBe(1);
    expect(result.metricsIngested).toBe(0);
    expect(result.eventsIngested).toBe(0);
    expect(broadcastTrace).toHaveBeenCalledTimes(1);

    const stats = collector.getBufferStats();
    expect(stats.spanBufferSize).toBe(1);
  });

  it('should ingest metrics and add to buffer', async () => {
    const result = await collector.ingest({
      metrics: [
        {
          serviceName: 'test-service',
          name: 'http.requests.total',
          value: 42,
          type: 'counter',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
    });

    expect(result.metricsIngested).toBe(1);
    expect(broadcastMetric).toHaveBeenCalledTimes(1);
  });

  it('should ingest events immediately (not buffered)', async () => {
    const result = await collector.ingest({
      events: [
        {
          serviceName: 'test-service',
          type: 'deploy',
          message: 'Deployed v1.2.3',
          level: 'info',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
    });

    expect(result.eventsIngested).toBe(1);
    expect(insertEvent).toHaveBeenCalledTimes(1);
    expect(broadcastEvent).toHaveBeenCalledTimes(1);
  });

  it('should flush buffers when threshold is reached', async () => {
    // Ingest enough spans to trigger auto-flush (buffer size = 10)
    const spans = Array.from({ length: 10 }, (_, i) => ({
      traceId: `trace-${i}`,
      spanId: `span-${i}`,
      serviceName: 'test-service',
      operation: `operation-${i}`,
      durationMs: 100 + i,
      error: false,
      startedAt: '2026-01-01T00:00:00.000Z',
      endedAt: '2026-01-01T00:00:00.100Z',
    }));

    await collector.ingest({ spans });

    expect(insertTraceBatch).toHaveBeenCalledTimes(1);
    expect(collector.getBufferStats().spanBufferSize).toBe(0);
  });

  it('should handle mixed payloads', async () => {
    const result = await collector.ingest({
      spans: [
        {
          traceId: 'trace-1',
          spanId: 'span-1',
          serviceName: 'test-service',
          operation: 'GET /api',
          durationMs: 100,
          error: false,
          startedAt: '2026-01-01T00:00:00.000Z',
          endedAt: '2026-01-01T00:00:00.100Z',
        },
      ],
      metrics: [
        {
          serviceName: 'test-service',
          name: 'cpu.usage',
          value: 65.5,
          type: 'gauge',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
      events: [
        {
          serviceName: 'test-service',
          type: 'alert',
          message: 'High CPU',
          level: 'warn',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
    });

    expect(result.spansIngested).toBe(1);
    expect(result.metricsIngested).toBe(1);
    expect(result.eventsIngested).toBe(1);
  });

  it('should flush on stop', () => {
    collector.start();
    // Add items to buffer
    collector.ingest({
      spans: [
        {
          traceId: 'trace-1',
          spanId: 'span-1',
          serviceName: 'svc',
          operation: 'op',
          durationMs: 10,
          error: false,
          startedAt: '2026-01-01T00:00:00.000Z',
          endedAt: '2026-01-01T00:00:00.010Z',
        },
      ],
    });

    collector.stop();

    expect(insertTraceBatch).toHaveBeenCalledTimes(1);
  });
});
