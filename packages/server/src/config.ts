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
    port: parseInt(process.env.PULSAFLY_PORT ?? '3899', 10),
    host: process.env.PULSAFLY_HOST ?? '0.0.0.0',
    dbPath: process.env.PULSAFLY_DB_PATH ?? './data/pulsafly.db',
    corsOrigins: (process.env.PULSAFLY_CORS_ORIGINS ?? 'http://localhost:5173').split(','),
    apiKeyHeader: 'x-pulsafly-key',
    retentionDays: parseInt(process.env.PULSAFLY_RETENTION_DAYS ?? '30', 10),
    aggregationIntervalMs: parseInt(process.env.PULSAFLY_AGGREGATION_INTERVAL ?? '10000', 10),
    maxBatchSize: parseInt(process.env.PULSAFLY_MAX_BATCH_SIZE ?? '1000', 10),
    wsHeartbeatIntervalMs: 30000,
  };
}
