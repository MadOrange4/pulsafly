import { getDatabase } from '../database/index.js';
import { logger } from '../utils/logger.js';

export interface AlertRule {
  id: string;
  name: string;
  service: string;
  condition: 'error_rate_above' | 'latency_above' | 'throughput_below';
  threshold: number;
  windowMinutes: number;
  enabled: boolean;
}

export interface Alert {
  rule: AlertRule;
  currentValue: number;
  triggeredAt: string;
}

type AlertCallback = (alert: Alert) => void;

export class AlertingService {
  private rules: AlertRule[] = [];
  private interval: ReturnType<typeof setInterval> | null = null;
  private callbacks: AlertCallback[] = [];
  private readonly checkIntervalMs: number;

  constructor(checkIntervalMs = 30000) {
    this.checkIntervalMs = checkIntervalMs;
  }

  start(): void {
    this.interval = setInterval(() => this.evaluate(), this.checkIntervalMs);
    logger.info('Alerting service started');
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  addRule(rule: AlertRule): void {
    this.rules.push(rule);
    logger.info(`Alert rule added: ${rule.name}`);
  }

  removeRule(id: string): void {
    this.rules = this.rules.filter((r) => r.id !== id);
  }

  getRules(): AlertRule[] {
    return [...this.rules];
  }

  onAlert(callback: AlertCallback): void {
    this.callbacks.push(callback);
  }

  evaluate(): void {
    const db = getDatabase();
    const now = new Date();

    for (const rule of this.rules) {
      if (!rule.enabled) continue;

      const windowStart = new Date(now.getTime() - rule.windowMinutes * 60 * 1000).toISOString();
      const windowEnd = now.toISOString();

      try {
        let currentValue: number;

        switch (rule.condition) {
          case 'error_rate_above': {
            const result = db
              .prepare(
                `SELECT
                  COUNT(*) as total,
                  SUM(CASE WHEN error = 1 THEN 1 ELSE 0 END) as errors
                FROM traces
                WHERE service_name = ? AND started_at >= ? AND started_at <= ?`,
              )
              .get(rule.service, windowStart, windowEnd) as { total: number; errors: number };
            currentValue = result.total > 0 ? (result.errors / result.total) * 100 : 0;
            break;
          }
          case 'latency_above': {
            const result = db
              .prepare(
                `SELECT AVG(duration_ms) as avg_latency
                FROM traces
                WHERE service_name = ? AND started_at >= ? AND started_at <= ?`,
              )
              .get(rule.service, windowStart, windowEnd) as { avg_latency: number | null };
            currentValue = result.avg_latency ?? 0;
            break;
          }
          case 'throughput_below': {
            const result = db
              .prepare(
                `SELECT COUNT(*) as count
                FROM traces
                WHERE service_name = ? AND started_at >= ? AND started_at <= ?`,
              )
              .get(rule.service, windowStart, windowEnd) as { count: number };
            // Convert to requests per minute
            currentValue = result.count / rule.windowMinutes;
            break;
          }
        }

        const triggered =
          rule.condition === 'throughput_below'
            ? currentValue < rule.threshold
            : currentValue > rule.threshold;

        if (triggered) {
          const alert: Alert = {
            rule,
            currentValue: Math.round(currentValue * 100) / 100,
            triggeredAt: now.toISOString(),
          };
          logger.warn(`Alert triggered: ${rule.name}`, {
            currentValue: alert.currentValue,
            threshold: rule.threshold,
          });
          for (const cb of this.callbacks) {
            cb(alert);
          }
        }
      } catch (err) {
        logger.error(`Alert evaluation failed for rule: ${rule.name}`, { error: String(err) });
      }
    }
  }
}
