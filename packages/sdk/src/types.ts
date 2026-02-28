export interface TraceStackConfig {
  /** TraceStack server URL (e.g., http://localhost:3899) */
  serverUrl: string;
  /** API key for authentication */
  apiKey: string;
  /** Service name to identify this application */
  serviceName: string;
  /** Enable debug logging */
  debug?: boolean;
  /** Batch size before auto-flush */
  batchSize?: number;
  /** Auto-flush interval in milliseconds */
  flushIntervalMs?: number;
  /** Maximum retry attempts for failed sends */
  maxRetries?: number;
  /** Enable automatic HTTP request tracing */
  autoInstrument?: boolean;
}

export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string | null;
  serviceName: string;
  operation: string;
  durationMs: number;
  statusCode?: number;
  error: boolean;
  metadata?: Record<string, unknown>;
  startedAt: string;
  endedAt: string;
}

export interface Metric {
  serviceName: string;
  name: string;
  value: number;
  type: 'counter' | 'gauge' | 'histogram';
  tags?: Record<string, string>;
  timestamp: string;
}

export interface Event {
  serviceName: string;
  type: string;
  message: string;
  level: 'info' | 'warn' | 'error' | 'critical';
  metadata?: Record<string, unknown>;
  traceId?: string;
  timestamp: string;
}

export interface IngestPayload {
  spans?: Span[];
  metrics?: Metric[];
  events?: Event[];
}

export interface SpanContext {
  traceId: string;
  spanId: string;
}
