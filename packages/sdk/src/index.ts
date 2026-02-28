import type { TraceStackConfig } from './types.js';
import { Tracer } from './tracer.js';
import { MetricsCollector } from './metrics.js';
import { Transport } from './transport.js';

export type { TraceStackConfig, Span, Metric, Event, SpanContext } from './types.js';
export { Tracer } from './tracer.js';
export { MetricsCollector } from './metrics.js';
export { Transport } from './transport.js';
export { expressMiddleware } from './middleware/express.js';
export { instrumentFetch } from './middleware/fetch.js';

/**
 * Main TraceStack SDK entry point.
 *
 * Usage:
 * ```typescript
 * import { TraceStack } from '@tracestack/sdk';
 *
 * const ts = new TraceStack({
 *   serverUrl: 'http://localhost:3899',
 *   apiKey: 'ts_dev_key_12345',
 *   serviceName: 'my-api',
 * });
 *
 * ts.start();
 *
 * // Manual tracing
 * const result = await ts.tracer.trace('db.query', async (ctx) => {
 *   return await db.query('SELECT * FROM users');
 * });
 *
 * // Metrics
 * ts.metrics.increment('user.signup');
 * ts.metrics.histogram('payment.amount', 99.99, { currency: 'USD' });
 *
 * // Express middleware
 * import { expressMiddleware } from '@tracestack/sdk';
 * app.use(expressMiddleware(ts.tracer, ts.metrics));
 *
 * // Graceful shutdown
 * process.on('SIGTERM', () => ts.stop());
 * ```
 */
export class TraceStack {
  public readonly tracer: Tracer;
  public readonly metrics: MetricsCollector;
  public readonly transport: Transport;
  private readonly config: TraceStackConfig;

  constructor(config: TraceStackConfig) {
    this.config = {
      batchSize: 50,
      flushIntervalMs: 10000,
      maxRetries: 3,
      debug: false,
      ...config,
    };

    this.transport = new Transport(this.config);
    this.tracer = new Tracer(this.config);
    this.metrics = new MetricsCollector(this.config);
  }

  /** Start the SDK (begins auto-flushing) */
  start(): void {
    this.tracer.start();
    this.metrics.start();

    if (this.config.debug) {
      console.debug(`[TraceStack] SDK initialized for service: ${this.config.serviceName}`);
    }
  }

  /** Stop the SDK and flush remaining data */
  async stop(): Promise<void> {
    await this.tracer.stop();
    await this.metrics.stop();

    if (this.config.debug) {
      console.debug('[TraceStack] SDK stopped');
    }
  }

  /** Send a custom event */
  async event(
    type: string,
    message: string,
    level: 'info' | 'warn' | 'error' | 'critical' = 'info',
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.transport.send({
      events: [
        {
          serviceName: this.config.serviceName,
          type,
          message,
          level,
          metadata,
          traceId: this.tracer.getCurrentContext()?.traceId,
          timestamp: new Date().toISOString(),
        },
      ],
    });
  }
}
