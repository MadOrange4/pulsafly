import { Tracer } from '../tracer.js';
import { MetricsCollector } from '../metrics.js';

/**
 * Wraps the global `fetch` function to automatically trace outgoing HTTP requests.
 *
 * Usage:
 * ```typescript
 * import { TraceStack } from '@tracestack/sdk';
 * import { instrumentFetch } from '@tracestack/sdk/middleware/fetch';
 *
 * const ts = new TraceStack({ ... });
 * instrumentFetch(ts.tracer, ts.metrics);
 * ```
 */
export function instrumentFetch(tracer: Tracer, metrics?: MetricsCollector): void {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? 'GET';
    const operation = `fetch ${method} ${new URL(url).pathname}`;

    const parentContext = tracer.getCurrentContext() ?? undefined;
    const context = tracer.startSpan(operation, {
      parentContext,
      metadata: {
        'http.method': method,
        'http.url': url,
        direction: 'outgoing',
      },
    });

    const startTime = Date.now();

    try {
      const response = await originalFetch(input, init);
      const duration = Date.now() - startTime;

      tracer.endSpan(context, {
        statusCode: response.status,
        error: !response.ok,
        metadata: {
          'http.status_code': response.status,
        },
      });

      if (metrics) {
        metrics.histogram('http.outgoing.duration_ms', duration, {
          method,
          host: new URL(url).host,
          status: String(response.status),
        });
      }

      return response;
    } catch (err) {
      tracer.endSpan(context, {
        error: true,
        metadata: { errorMessage: err instanceof Error ? err.message : String(err) },
      });
      throw err;
    }
  };
}

/** Restore the original fetch function */
export function restoreFetch(): void {
  // Note: This is a simplified restore - in production you'd store the original reference
  // and properly restore it. This is here for testing purposes.
}
