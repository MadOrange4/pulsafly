import { getDatabase } from './index.js';

// ─── Trace Queries ───────────────────────────────────────────────────────────

export interface TraceRow {
  id: string;
  service_name: string;
  operation: string;
  duration_ms: number;
  status_code: number | null;
  error: number;
  parent_span_id: string | null;
  trace_id: string;
  span_id: string;
  metadata: string | null;
  started_at: string;
  ended_at: string;
  created_at: string;
}

export function insertTrace(trace: Omit<TraceRow, 'created_at'>): void {
  const db = getDatabase();
  db.prepare(
    `INSERT INTO traces (id, service_name, operation, duration_ms, status_code, error, parent_span_id, trace_id, span_id, metadata, started_at, ended_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    trace.id,
    trace.service_name,
    trace.operation,
    trace.duration_ms,
    trace.status_code,
    trace.error,
    trace.parent_span_id,
    trace.trace_id,
    trace.span_id,
    trace.metadata,
    trace.started_at,
    trace.ended_at,
  );
}

export function insertTraceBatch(traces: Omit<TraceRow, 'created_at'>[]): void {
  const db = getDatabase();
  const stmt = db.prepare(
    `INSERT INTO traces (id, service_name, operation, duration_ms, status_code, error, parent_span_id, trace_id, span_id, metadata, started_at, ended_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const insertMany = db.transaction((items: Omit<TraceRow, 'created_at'>[]) => {
    for (const trace of items) {
      stmt.run(
        trace.id,
        trace.service_name,
        trace.operation,
        trace.duration_ms,
        trace.status_code,
        trace.error,
        trace.parent_span_id,
        trace.trace_id,
        trace.span_id,
        trace.metadata,
        trace.started_at,
        trace.ended_at,
      );
    }
  });

  insertMany(traces);
}

export function getTraces(params: {
  service?: string;
  operation?: string;
  minDuration?: number;
  maxDuration?: number;
  error?: boolean;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}): TraceRow[] {
  const db = getDatabase();
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (params.service) {
    conditions.push('service_name = ?');
    values.push(params.service);
  }
  if (params.operation) {
    conditions.push('operation = ?');
    values.push(params.operation);
  }
  if (params.minDuration !== undefined) {
    conditions.push('duration_ms >= ?');
    values.push(params.minDuration);
  }
  if (params.maxDuration !== undefined) {
    conditions.push('duration_ms <= ?');
    values.push(params.maxDuration);
  }
  if (params.error !== undefined) {
    conditions.push('error = ?');
    values.push(params.error ? 1 : 0);
  }
  if (params.from) {
    conditions.push('started_at >= ?');
    values.push(params.from);
  }
  if (params.to) {
    conditions.push('started_at <= ?');
    values.push(params.to);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = params.limit ?? 100;
  const offset = params.offset ?? 0;

  return db
    .prepare(
      `SELECT * FROM traces ${where} ORDER BY started_at DESC LIMIT ? OFFSET ?`,
    )
    .all(...values, limit, offset) as TraceRow[];
}

export function getTraceById(traceId: string): TraceRow[] {
  const db = getDatabase();
  return db
    .prepare('SELECT * FROM traces WHERE trace_id = ? ORDER BY started_at ASC')
    .all(traceId) as TraceRow[];
}

// ─── Metric Queries ──────────────────────────────────────────────────────────

export interface MetricRow {
  id?: number;
  service_name: string;
  name: string;
  value: number;
  type: 'counter' | 'gauge' | 'histogram';
  tags: string | null;
  timestamp: string;
}

export function insertMetric(metric: MetricRow): void {
  const db = getDatabase();
  db.prepare(
    `INSERT INTO metrics (service_name, name, value, type, tags, timestamp)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(metric.service_name, metric.name, metric.value, metric.type, metric.tags, metric.timestamp);
}

export function insertMetricBatch(metrics: MetricRow[]): void {
  const db = getDatabase();
  const stmt = db.prepare(
    `INSERT INTO metrics (service_name, name, value, type, tags, timestamp)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  const insertMany = db.transaction((items: MetricRow[]) => {
    for (const m of items) {
      stmt.run(m.service_name, m.name, m.value, m.type, m.tags, m.timestamp);
    }
  });

  insertMany(metrics);
}

export function getMetrics(params: {
  service?: string;
  name?: string;
  from?: string;
  to?: string;
  limit?: number;
}): MetricRow[] {
  const db = getDatabase();
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (params.service) {
    conditions.push('service_name = ?');
    values.push(params.service);
  }
  if (params.name) {
    conditions.push('name = ?');
    values.push(params.name);
  }
  if (params.from) {
    conditions.push('timestamp >= ?');
    values.push(params.from);
  }
  if (params.to) {
    conditions.push('timestamp <= ?');
    values.push(params.to);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = params.limit ?? 1000;

  return db
    .prepare(`SELECT * FROM metrics ${where} ORDER BY timestamp DESC LIMIT ?`)
    .all(...values, limit) as MetricRow[];
}

// ─── Event Queries ───────────────────────────────────────────────────────────

export interface EventRow {
  id?: number;
  service_name: string;
  type: string;
  message: string;
  level: 'info' | 'warn' | 'error' | 'critical';
  metadata: string | null;
  trace_id: string | null;
  timestamp: string;
}

export function insertEvent(event: EventRow): void {
  const db = getDatabase();
  db.prepare(
    `INSERT INTO events (service_name, type, message, level, metadata, trace_id, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    event.service_name,
    event.type,
    event.message,
    event.level,
    event.metadata,
    event.trace_id,
    event.timestamp,
  );
}

export function getEvents(params: {
  service?: string;
  level?: string;
  from?: string;
  to?: string;
  limit?: number;
}): EventRow[] {
  const db = getDatabase();
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (params.service) {
    conditions.push('service_name = ?');
    values.push(params.service);
  }
  if (params.level) {
    conditions.push('level = ?');
    values.push(params.level);
  }
  if (params.from) {
    conditions.push('timestamp >= ?');
    values.push(params.from);
  }
  if (params.to) {
    conditions.push('timestamp <= ?');
    values.push(params.to);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = params.limit ?? 100;

  return db
    .prepare(`SELECT * FROM events ${where} ORDER BY timestamp DESC LIMIT ?`)
    .all(...values, limit) as EventRow[];
}

// ─── Aggregation Queries ─────────────────────────────────────────────────────

export function getServiceOverview(
  service: string,
  from: string,
  to: string,
): {
  totalRequests: number;
  errorCount: number;
  avgDuration: number;
  p95Duration: number;
  p99Duration: number;
} {
  const db = getDatabase();

  const stats = db
    .prepare(
      `SELECT
        COUNT(*) as total_requests,
        SUM(CASE WHEN error = 1 THEN 1 ELSE 0 END) as error_count,
        AVG(duration_ms) as avg_duration,
        0 as p95_duration,
        0 as p99_duration
      FROM traces
      WHERE service_name = ? AND started_at >= ? AND started_at <= ?`,
    )
    .get(service, from, to) as {
    total_requests: number;
    error_count: number;
    avg_duration: number;
    p95_duration: number;
    p99_duration: number;
  };

  // Calculate percentiles manually (SQLite doesn't have built-in percentile functions)
  const durations = db
    .prepare(
      `SELECT duration_ms FROM traces
       WHERE service_name = ? AND started_at >= ? AND started_at <= ?
       ORDER BY duration_ms ASC`,
    )
    .all(service, from, to) as { duration_ms: number }[];

  const p95 = percentile(durations.map((d) => d.duration_ms), 95);
  const p99 = percentile(durations.map((d) => d.duration_ms), 99);

  return {
    totalRequests: stats.total_requests,
    errorCount: stats.error_count,
    avgDuration: Math.round((stats.avg_duration ?? 0) * 100) / 100,
    p95Duration: p95,
    p99Duration: p99,
  };
}

export function getTimeSeriesData(
  service: string,
  from: string,
  to: string,
  bucketMinutes: number = 5,
): { timestamp: string; requests: number; errors: number; avgDuration: number }[] {
  const db = getDatabase();
  const bucketSeconds = bucketMinutes * 60;

  return db
    .prepare(
      `SELECT
        strftime('%Y-%m-%dT%H:', started_at) ||
          printf('%02d', (CAST(strftime('%M', started_at) AS INTEGER) / ?) * ?) ||
          ':00Z' as timestamp,
        COUNT(*) as requests,
        SUM(CASE WHEN error = 1 THEN 1 ELSE 0 END) as errors,
        ROUND(AVG(duration_ms), 2) as avgDuration
      FROM traces
      WHERE service_name = ? AND started_at >= ? AND started_at <= ?
      GROUP BY timestamp
      ORDER BY timestamp ASC`,
    )
    .all(bucketMinutes, bucketMinutes, service, from, to) as {
    timestamp: string;
    requests: number;
    errors: number;
    avgDuration: number;
  }[];
}

export function getServices(): { name: string; traceCount: number; lastSeen: string }[] {
  const db = getDatabase();
  return db
    .prepare(
      `SELECT
        service_name as name,
        COUNT(*) as traceCount,
        MAX(started_at) as lastSeen
      FROM traces
      GROUP BY service_name
      ORDER BY lastSeen DESC`,
    )
    .all() as { name: string; traceCount: number; lastSeen: string }[];
}

export function getOperations(service: string): { operation: string; count: number; avgDuration: number }[] {
  const db = getDatabase();
  return db
    .prepare(
      `SELECT
        operation,
        COUNT(*) as count,
        ROUND(AVG(duration_ms), 2) as avgDuration
      FROM traces
      WHERE service_name = ?
      GROUP BY operation
      ORDER BY count DESC`,
    )
    .all(service) as { operation: string; count: number; avgDuration: number }[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  const index = Math.ceil((p / 100) * sortedValues.length) - 1;
  return Math.round((sortedValues[Math.max(0, index)] ?? 0) * 100) / 100;
}
