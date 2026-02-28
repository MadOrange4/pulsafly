import { getDatabase } from '../database/index.js';
import { logger } from '../utils/logger.js';

export interface AggregatedBucket {
  serviceName: string;
  periodStart: string;
  periodEnd: string;
  totalRequests: number;
  errorCount: number;
  avgDurationMs: number;
  p50DurationMs: number;
  p95DurationMs: number;
  p99DurationMs: number;
  minDurationMs: number;
  maxDurationMs: number;
}

export class AggregatorService {
  private interval: ReturnType<typeof setInterval> | null = null;
  private readonly intervalMs: number;

  constructor(intervalMs = 60000) {
    this.intervalMs = intervalMs;
  }

  start(): void {
    this.interval = setInterval(() => this.aggregate(), this.intervalMs);
    logger.info('Aggregator service started', { intervalMs: this.intervalMs });
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    logger.info('Aggregator service stopped');
  }

  aggregate(): void {
    try {
      const db = getDatabase();
      const now = new Date();
      const periodEnd = new Date(
        Math.floor(now.getTime() / this.intervalMs) * this.intervalMs,
      ).toISOString();
      const periodStart = new Date(
        new Date(periodEnd).getTime() - this.intervalMs,
      ).toISOString();

      // Get all services with data in this period
      const services = db
        .prepare(
          `SELECT DISTINCT service_name FROM traces
           WHERE started_at >= ? AND started_at < ?`,
        )
        .all(periodStart, periodEnd) as { service_name: string }[];

      for (const { service_name } of services) {
        const durations = db
          .prepare(
            `SELECT duration_ms FROM traces
             WHERE service_name = ? AND started_at >= ? AND started_at < ?
             ORDER BY duration_ms ASC`,
          )
          .all(service_name, periodStart, periodEnd) as { duration_ms: number }[];

        if (durations.length === 0) continue;

        const values = durations.map((d) => d.duration_ms);
        const errorCount = db
          .prepare(
            `SELECT COUNT(*) as count FROM traces
             WHERE service_name = ? AND started_at >= ? AND started_at < ? AND error = 1`,
          )
          .get(service_name, periodStart, periodEnd) as { count: number };

        const bucket: AggregatedBucket = {
          serviceName: service_name,
          periodStart,
          periodEnd,
          totalRequests: values.length,
          errorCount: errorCount.count,
          avgDurationMs: round(values.reduce((a, b) => a + b, 0) / values.length),
          p50DurationMs: percentile(values, 50),
          p95DurationMs: percentile(values, 95),
          p99DurationMs: percentile(values, 99),
          minDurationMs: values[0] ?? 0,
          maxDurationMs: values[values.length - 1] ?? 0,
        };

        db.prepare(
          `INSERT INTO aggregated_metrics
           (service_name, period_start, period_end, total_requests, error_count,
            avg_duration_ms, p50_duration_ms, p95_duration_ms, p99_duration_ms,
            min_duration_ms, max_duration_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          bucket.serviceName,
          bucket.periodStart,
          bucket.periodEnd,
          bucket.totalRequests,
          bucket.errorCount,
          bucket.avgDurationMs,
          bucket.p50DurationMs,
          bucket.p95DurationMs,
          bucket.p99DurationMs,
          bucket.minDurationMs,
          bucket.maxDurationMs,
        );
      }

      if (services.length > 0) {
        logger.debug(`Aggregated metrics for ${services.length} services`);
      }
    } catch (err) {
      logger.error('Aggregation failed', { error: String(err) });
    }
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return round(sorted[Math.max(0, idx)] ?? 0);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
