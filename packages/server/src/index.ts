import http from 'http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { initDatabase, closeDatabase } from './database/index.js';
import { CollectorService } from './services/collector.js';
import { AggregatorService } from './services/aggregator.js';
import { AlertingService } from './services/alerting.js';
import { setupWebSocket, broadcastEvent } from './websocket/index.js';
import { logger } from './utils/logger.js';

const config = loadConfig();

// ─── Initialize Database ───────────────────────────────────────────────
initDatabase(config.dbPath);

// ─── Initialize Services ───────────────────────────────────────────────
const collector = new CollectorService(config.maxBatchSize, 5000);
const aggregator = new AggregatorService(config.aggregationIntervalMs);
const alerting = new AlertingService(30000);

// Forward alerts via WebSocket
alerting.onAlert((alert) => {
  broadcastEvent({
    type: 'alert',
    serviceName: alert.rule.service,
    message: `Alert: ${alert.rule.name} — current value: ${alert.currentValue} (threshold: ${alert.rule.threshold})`,
    level: 'critical',
    timestamp: alert.triggeredAt,
  });
});

// ─── Create Express App + HTTP Server ──────────────────────────────────
const app = createApp(collector);
const server = http.createServer(app);

// ─── WebSocket ─────────────────────────────────────────────────────────
setupWebSocket(server, config);

// ─── Start Services ────────────────────────────────────────────────────
collector.start();
aggregator.start();
alerting.start();

// ─── Start Listening ───────────────────────────────────────────────────
server.listen(config.port, config.host, () => {
  logger.info(`🚀 TraceStack server running at http://${config.host}:${config.port}`);
  logger.info(`📡 WebSocket available at ws://${config.host}:${config.port}/ws`);
  logger.info(`📊 Dashboard API at http://${config.host}:${config.port}/api`);
});

// ─── Graceful Shutdown ─────────────────────────────────────────────────
function shutdown(signal: string) {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  collector.stop();
  aggregator.stop();
  alerting.stop();

  server.close(() => {
    closeDatabase();
    logger.info('Server closed');
    process.exit(0);
  });

  // Force close after 10 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
