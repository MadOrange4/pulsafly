import { nanoid } from 'nanoid';
import type { TraceStackConfig, Span, SpanContext } from './types.js';
import { Transport } from './transport.js';

interface ActiveSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string | null;
  operation: string;
  startTime: number;
  metadata: Record<string, unknown>;
}

export class Tracer {
  private readonly config: TraceStackConfig;
  private readonly transport: Transport;
  private spanBuffer: Span[] = [];
  private flushInterval: ReturnType<typeof setInterval> | null = null;
  private activeSpans = new Map<string, ActiveSpan>();

  // Async local storage for automatic context propagation
  private currentContext: SpanContext | null = null;

  constructor(config: TraceStackConfig) {
    this.config = config;
    this.transport = new Transport(config);
  }

  /** Start auto-flushing buffered spans */
  start(): void {
    const intervalMs = this.config.flushIntervalMs ?? 10000;
    this.flushInterval = setInterval(() => this.flush(), intervalMs);

    if (this.config.debug) {
      console.debug(`[TraceStack] Tracer started for service: ${this.config.serviceName}`);
    }
  }

  /** Stop the tracer and flush remaining spans */
  async stop(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    await this.flush();
  }

  /** Start a new span */
  startSpan(
    operation: string,
    options?: { parentContext?: SpanContext; metadata?: Record<string, unknown> },
  ): SpanContext {
    const traceId = options?.parentContext?.traceId ?? nanoid(16);
    const spanId = nanoid(16);
    const parentSpanId = options?.parentContext?.spanId ?? null;

    const active: ActiveSpan = {
      traceId,
      spanId,
      parentSpanId,
      operation,
      startTime: Date.now(),
      metadata: options?.metadata ?? {},
    };

    this.activeSpans.set(spanId, active);
    const context: SpanContext = { traceId, spanId };
    this.currentContext = context;

    return context;
  }

  /** End an active span */
  endSpan(
    context: SpanContext,
    options?: { statusCode?: number; error?: boolean; metadata?: Record<string, unknown> },
  ): void {
    const active = this.activeSpans.get(context.spanId);
    if (!active) {
      if (this.config.debug) {
        console.warn(`[TraceStack] Span ${context.spanId} not found`);
      }
      return;
    }

    this.activeSpans.delete(context.spanId);
    const endTime = Date.now();

    const span: Span = {
      traceId: active.traceId,
      spanId: active.spanId,
      parentSpanId: active.parentSpanId,
      serviceName: this.config.serviceName,
      operation: active.operation,
      durationMs: endTime - active.startTime,
      statusCode: options?.statusCode,
      error: options?.error ?? false,
      metadata: { ...active.metadata, ...options?.metadata },
      startedAt: new Date(active.startTime).toISOString(),
      endedAt: new Date(endTime).toISOString(),
    };

    this.spanBuffer.push(span);

    // Auto-flush if buffer is full
    if (this.spanBuffer.length >= (this.config.batchSize ?? 50)) {
      void this.flush();
    }
  }

  /** Instrument an async function automatically */
  async trace<T>(
    operation: string,
    fn: (context: SpanContext) => Promise<T>,
    options?: { metadata?: Record<string, unknown> },
  ): Promise<T> {
    const parentContext = this.currentContext ?? undefined;
    const context = this.startSpan(operation, { parentContext, metadata: options?.metadata });

    try {
      const result = await fn(context);
      this.endSpan(context, { error: false });
      return result;
    } catch (err) {
      this.endSpan(context, {
        error: true,
        metadata: { errorMessage: err instanceof Error ? err.message : String(err) },
      });
      throw err;
    }
  }

  /** Get current trace context (for propagation) */
  getCurrentContext(): SpanContext | null {
    return this.currentContext;
  }

  /** Flush buffered spans to the server */
  async flush(): Promise<void> {
    if (this.spanBuffer.length === 0) return;

    const spans = [...this.spanBuffer];
    this.spanBuffer = [];

    const success = await this.transport.send({ spans });
    if (!success) {
      // Re-add failed spans back to buffer (at the front)
      this.spanBuffer.unshift(...spans);
      if (this.config.debug) {
        console.warn(`[TraceStack] Failed to flush ${spans.length} spans, re-queued`);
      }
    }
  }

  /** Get buffer statistics */
  getStats(): { bufferedSpans: number; activeSpans: number } {
    return {
      bufferedSpans: this.spanBuffer.length,
      activeSpans: this.activeSpans.size,
    };
  }
}
