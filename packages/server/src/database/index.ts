import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';
import { logger } from '../utils/logger.js';

let db: Database.Database;

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

export function initDatabase(dbPath: string): Database.Database {
  // Ensure the directory exists
  const dir = path.dirname(dbPath);
  if (dir && dir !== '.') {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(dbPath);

  // Enable WAL mode for better concurrent read/write performance
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');

  runMigrations(db);
  logger.info('Database initialized', { path: dbPath });

  return db;
}

function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = new Set(
    db
      .prepare('SELECT name FROM migrations')
      .all()
      .map((row) => (row as { name: string }).name),
  );

  for (const migration of migrations) {
    if (!applied.has(migration.name)) {
      db.transaction(() => {
        db.exec(migration.sql);
        db.prepare('INSERT INTO migrations (name) VALUES (?)').run(migration.name);
      })();
      logger.info(`Applied migration: ${migration.name}`);
    }
  }
}

const migrations = [
  {
    name: '001_create_traces',
    sql: `
      CREATE TABLE IF NOT EXISTS traces (
        id TEXT PRIMARY KEY,
        service_name TEXT NOT NULL,
        operation TEXT NOT NULL,
        duration_ms REAL NOT NULL,
        status_code INTEGER,
        error INTEGER NOT NULL DEFAULT 0,
        parent_span_id TEXT,
        trace_id TEXT NOT NULL,
        span_id TEXT NOT NULL,
        metadata TEXT,
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_traces_service ON traces(service_name);
      CREATE INDEX IF NOT EXISTS idx_traces_trace_id ON traces(trace_id);
      CREATE INDEX IF NOT EXISTS idx_traces_started_at ON traces(started_at);
      CREATE INDEX IF NOT EXISTS idx_traces_operation ON traces(operation);
    `,
  },
  {
    name: '002_create_metrics',
    sql: `
      CREATE TABLE IF NOT EXISTS metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        service_name TEXT NOT NULL,
        name TEXT NOT NULL,
        value REAL NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('counter', 'gauge', 'histogram')),
        tags TEXT,
        timestamp TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_metrics_service ON metrics(service_name);
      CREATE INDEX IF NOT EXISTS idx_metrics_name ON metrics(name);
      CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON metrics(timestamp);
    `,
  },
  {
    name: '003_create_events',
    sql: `
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        service_name TEXT NOT NULL,
        type TEXT NOT NULL,
        message TEXT NOT NULL,
        level TEXT NOT NULL CHECK(level IN ('info', 'warn', 'error', 'critical')),
        metadata TEXT,
        trace_id TEXT,
        timestamp TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_events_service ON events(service_name);
      CREATE INDEX IF NOT EXISTS idx_events_level ON events(level);
      CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp);
    `,
  },
  {
    name: '004_create_aggregated_metrics',
    sql: `
      CREATE TABLE IF NOT EXISTS aggregated_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        service_name TEXT NOT NULL,
        period_start TEXT NOT NULL,
        period_end TEXT NOT NULL,
        total_requests INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        avg_duration_ms REAL,
        p50_duration_ms REAL,
        p95_duration_ms REAL,
        p99_duration_ms REAL,
        min_duration_ms REAL,
        max_duration_ms REAL
      );

      CREATE INDEX IF NOT EXISTS idx_agg_service ON aggregated_metrics(service_name);
      CREATE INDEX IF NOT EXISTS idx_agg_period ON aggregated_metrics(period_start);
    `,
  },
];

export function closeDatabase(): void {
  if (db) {
    db.close();
    logger.info('Database connection closed');
  }
}
