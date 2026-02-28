import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MetricsCollector } from '../src/metrics.js';

vi.mock('../src/transport.js', () => ({
  Transport: vi.fn().mockImplementation(() => ({
    send: vi.fn().mockResolvedValue(true),
  })),
}));

describe('MetricsCollector', () => {
  let metrics: MetricsCollector;

  beforeEach(() => {
    vi.clearAllMocks();
    metrics = new MetricsCollector({
      serverUrl: 'http://localhost:3899',
      apiKey: 'test-key',
      serviceName: 'test-service',
      flushIntervalMs: 60000,
    });
  });

  it('should increment counters', () => {
    metrics.increment('requests.total');
    metrics.increment('requests.total', 5);
    // Counter value should accumulate
  });

  it('should set gauges', () => {
    metrics.gauge('cpu.usage', 65.5);
    metrics.gauge('cpu.usage', 70.2);
  });

  it('should record histograms', () => {
    metrics.histogram('response.time', 150);
    metrics.histogram('response.time', 200);
    metrics.histogram('response.time', 100);
  });

  it('should support tags', () => {
    metrics.increment('requests.total', 1, { method: 'GET', path: '/api/users' });
    metrics.histogram('response.time', 150, { method: 'POST' });
  });

  it('should time async operations', async () => {
    const result = await metrics.time('db.query', async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return 'result';
    });

    expect(result).toBe('result');
  });

  it('should time operations even on error', async () => {
    await expect(
      metrics.time('db.query', async () => {
        throw new Error('db error');
      }),
    ).rejects.toThrow('db error');
  });
});
