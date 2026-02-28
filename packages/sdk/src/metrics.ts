import type { TraceStackConfig, Metric } from './types.js';
import { Transport } from './transport.js';

export class MetricsCollector {
  private readonly config: TraceStackConfig;
  private readonly transport: Transport;
  private buffer: Metric[] = [];
  private counters = new Map<string, number>();
  private gauges = new Map<string, number>();
  private histograms = new Map<string, number[]>();
  private flushInterval: ReturnType<typeof setInterval> | null = null;

  constructor(config: TraceStackConfig) {
    this.config = config;
    this.transport = new Transport(config);
  }

  start(): void {
    const intervalMs = this.config.flushIntervalMs ?? 10000;
    this.flushInterval = setInterval(() => this.flush(), intervalMs);
  }

  async stop(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    await this.flush();
  }

  /** Increment a counter metric */
  increment(name: string, value = 1, tags?: Record<string, string>): void {
    const key = this.metricKey(name, tags);
    this.counters.set(key, (this.counters.get(key) ?? 0) + value);

    this.buffer.push({
      serviceName: this.config.serviceName,
      name,
      value: this.counters.get(key)!,
      type: 'counter',
      tags,
      timestamp: new Date().toISOString(),
    });
  }

  /** Set a gauge metric */
  gauge(name: string, value: number, tags?: Record<string, string>): void {
    const key = this.metricKey(name, tags);
    this.gauges.set(key, value);

    this.buffer.push({
      serviceName: this.config.serviceName,
      name,
      value,
      type: 'gauge',
      tags,
      timestamp: new Date().toISOString(),
    });
  }

  /** Record a histogram value (e.g., response time) */
  histogram(name: string, value: number, tags?: Record<string, string>): void {
    const key = this.metricKey(name, tags);
    const values = this.histograms.get(key) ?? [];
    values.push(value);
    this.histograms.set(key, values);

    this.buffer.push({
      serviceName: this.config.serviceName,
      name,
      value,
      type: 'histogram',
      tags,
      timestamp: new Date().toISOString(),
    });
  }

  /** Time an async operation and record as histogram */
  async time<T>(
    name: string,
    fn: () => Promise<T>,
    tags?: Record<string, string>,
  ): Promise<T> {
    const start = Date.now();
    try {
      const result = await fn();
      this.histogram(name, Date.now() - start, tags);
      return result;
    } catch (err) {
      this.histogram(name, Date.now() - start, { ...tags, error: 'true' });
      throw err;
    }
  }

  async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    const metrics = [...this.buffer];
    this.buffer = [];

    const success = await this.transport.send({ metrics });
    if (!success) {
      this.buffer.unshift(...metrics);
    }
  }

  private metricKey(name: string, tags?: Record<string, string>): string {
    const tagStr = tags ? Object.entries(tags).sort().map(([k, v]) => `${k}=${v}`).join(',') : '';
    return `${name}:${tagStr}`;
  }
}
