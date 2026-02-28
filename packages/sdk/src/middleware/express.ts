import type { Request, Response, NextFunction } from 'express';
import { Tracer } from '../tracer.js';
import { MetricsCollector } from '../metrics.js';

/**
 * Express middleware that automatically traces incoming HTTP requests
 * and records metrics (request count, duration, error rate).
 *
 * Usage:
 * ```typescript
 * import { TraceStack } from '@tracestack/sdk';
 * import { expressMiddleware } from '@tracestack/sdk/middleware/express';
 *
 * const ts = new TraceStack({ ... });
 * app.use(expressMiddleware(ts.tracer, ts.metrics));
 * ```
 */
export function expressMiddleware(tracer: Tracer, metrics?: MetricsCollector) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const operation = `${req.method} ${req.route?.path ?? req.path}`;
    const context = tracer.startSpan(operation, {
      metadata: {
        'http.method': req.method,
        'http.url': req.originalUrl,
        'http.route': req.route?.path ?? req.path,
        'http.user_agent': req.get('user-agent'),
      },
    });

    const startTime = Date.now();

    // Hook into response finish
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const isError = res.statusCode >= 400;

      tracer.endSpan(context, {
        statusCode: res.statusCode,
        error: isError,
        metadata: {
          'http.status_code': res.statusCode,
          'http.response_size': res.get('content-length'),
        },
      });

      if (metrics) {
        metrics.increment('http.requests.total', 1, {
          method: req.method,
          path: req.route?.path ?? req.path,
          status: String(res.statusCode),
        });

        metrics.histogram('http.request.duration_ms', duration, {
          method: req.method,
          path: req.route?.path ?? req.path,
        });

        if (isError) {
          metrics.increment('http.requests.errors', 1, {
            method: req.method,
            status: String(res.statusCode),
          });
        }
      }
    });

    next();
  };
}
