const API_BASE = '/api';
const API_KEY = 'ts_dev_key_12345';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-tracestack-key': API_KEY,
      ...options?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Service {
  name: string;
  traceCount: number;
  lastSeen: string;
}

export interface Trace {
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
}

export interface TraceDetail {
  traceId: string;
  spans: Trace[];
  rootSpans: Trace[];
  totalSpans: number;
  totalDurationMs: number;
}

export interface MetricPoint {
  service_name: string;
  name: string;
  value: number;
  type: string;
  tags: string | null;
  timestamp: string;
}

export interface ServiceOverview {
  totalRequests: number;
  errorCount: number;
  avgDuration: number;
  p95Duration: number;
  p99Duration: number;
}

export interface TimeSeriesPoint {
  timestamp: string;
  requests: number;
  errors: number;
  avgDuration: number;
}

export interface HealthStatus {
  status: string;
  timestamp: string;
  version: string;
  uptime: number;
  database: string;
  wsClients: number;
  memory: { rss: number; heapUsed: number };
}

export interface EventRow {
  id: number;
  service_name: string;
  type: string;
  message: string;
  level: string;
  metadata: string | null;
  trace_id: string | null;
  timestamp: string;
}

// ─── API Functions ───────────────────────────────────────────────────────────

export const api = {
  health: () => request<HealthStatus>('/health'),

  getServices: () => request<{ data: Service[] }>('/services').then((r) => r.data),

  getTraces: (params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return request<{ data: Trace[]; count: number; hasMore: boolean }>(`/traces${query}`);
  },

  getTraceDetail: (traceId: string) => request<TraceDetail>(`/traces/${traceId}`),

  getServiceOverview: (service: string, from?: string, to?: string) => {
    const params = new URLSearchParams({ service });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return request<ServiceOverview>(`/metrics/overview?${params}`);
  },

  getTimeSeries: (service: string, from?: string, to?: string, bucket?: number) => {
    const params = new URLSearchParams({ service });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (bucket) params.set('bucket', String(bucket));
    return request<{ data: TimeSeriesPoint[] }>(`/metrics/timeseries?${params}`).then(
      (r) => r.data,
    );
  },

  getMetrics: (params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return request<{ data: MetricPoint[] }>(`/metrics${query}`).then((r) => r.data);
  },

  getEvents: (params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return request<{ data: EventRow[] }>(`/events${query}`).then((r) => r.data);
  },
};
