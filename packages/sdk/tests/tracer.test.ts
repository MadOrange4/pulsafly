import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Tracer } from '../src/tracer.js';

vi.mock('../src/transport.js', () => ({
  Transport: vi.fn().mockImplementation(() => ({
    send: vi.fn().mockResolvedValue(true),
  })),
}));

vi.mock('nanoid', () => ({
  nanoid: () => `test-${Math.random().toString(36).slice(2, 10)}`,
}));

describe('Tracer', () => {
  let tracer: Tracer;

  beforeEach(() => {
    vi.clearAllMocks();
    tracer = new Tracer({
      serverUrl: 'http://localhost:3899',
      apiKey: 'test-key',
      serviceName: 'test-service',
      flushIntervalMs: 60000,
      batchSize: 50,
    });
  });

  it('should start a span and return context', () => {
    const ctx = tracer.startSpan('test-operation');
    expect(ctx).toHaveProperty('traceId');
    expect(ctx).toHaveProperty('spanId');
    expect(tracer.getStats().activeSpans).toBe(1);
  });

  it('should end a span and add to buffer', () => {
    const ctx = tracer.startSpan('test-operation');
    tracer.endSpan(ctx, { statusCode: 200 });
    expect(tracer.getStats().activeSpans).toBe(0);
    expect(tracer.getStats().bufferedSpans).toBe(1);
  });

  it('should support parent-child spans', () => {
    const parent = tracer.startSpan('parent-operation');
    const child = tracer.startSpan('child-operation', { parentContext: parent });

    expect(child.traceId).toBe(parent.traceId);
    expect(child.spanId).not.toBe(parent.spanId);
  });

  it('should trace async functions', async () => {
    const result = await tracer.trace('async-operation', async () => {
      return 'hello';
    });

    expect(result).toBe('hello');
    expect(tracer.getStats().bufferedSpans).toBe(1);
    expect(tracer.getStats().activeSpans).toBe(0);
  });

  it('should mark error spans on throw', async () => {
    await expect(
      tracer.trace('failing-operation', async () => {
        throw new Error('test error');
      }),
    ).rejects.toThrow('test error');

    expect(tracer.getStats().bufferedSpans).toBe(1);
  });

  it('should update current context', () => {
    expect(tracer.getCurrentContext()).toBeNull();
    const ctx = tracer.startSpan('op');
    expect(tracer.getCurrentContext()).toEqual(ctx);
  });

  it('should ignore ending unknown spans', () => {
    tracer.endSpan({ traceId: 'unknown', spanId: 'unknown' });
    expect(tracer.getStats().bufferedSpans).toBe(0);
  });
});
