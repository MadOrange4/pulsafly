export interface Config {
  port: number;
  host: string;
  dbPath: string;
  corsOrigins: string[];
  apiKeyHeader: string;
  retentionDays: number;
  aggregationIntervalMs: number;
  maxBatchSize: number;
  wsHeartbeatIntervalMs: number;
}

export function loadConfig(): Config {
  return {
    port: parseInt(process.env.TRACESTACK_PORT ?? '3899', 10),
    host: process.env.TRACESTACK_HOST ?? '0.0.0.0',
    dbPath: process.env.TRACESTACK_DB_PATH ?? './tracestack.db',
    corsOrigins: (process.env.TRACESTACK_CORS_ORIGINS ?? 'http://localhost:5173').split(','),
    apiKeyHeader: 'x-tracestack-key',
    retentionDays: parseInt(process.env.TRACESTACK_RETENTION_DAYS ?? '30', 10),
    aggregationIntervalMs: parseInt(process.env.TRACESTACK_AGGREGATION_INTERVAL ?? '10000', 10),
    maxBatchSize: parseInt(process.env.TRACESTACK_MAX_BATCH_SIZE ?? '1000', 10),
    wsHeartbeatIntervalMs: 30000,
  };
}
