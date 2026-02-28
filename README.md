<div align="center">

# 🔍 TraceStack

**Lightweight, open-source Application Performance Monitoring (APM)**

Built with TypeScript · React · Node.js · SQLite · WebSocket

[![CI](https://github.com/onuroluc/tracestack/actions/workflows/ci.yml/badge.svg)](https://github.com/onuroluc/tracestack/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)

<img src="packages/dashboard/public/favicon.svg" width="80" height="80" alt="TraceStack Logo" />

</div>

---

## Overview

TraceStack is a self-hosted APM platform that gives you complete visibility into your application's performance. Collect distributed traces, metrics, and events from your services and visualize them in a real-time dashboard.

### Key Features

- **Distributed Tracing** — Trace requests across microservices with parent-child span relationships
- **Real-time Metrics** — Collect counters, gauges, and histograms with automatic aggregation
- **Live Dashboard** — React-based UI with WebSocket-powered real-time updates
- **Drop-in SDK** — Instrument any Node.js app with 3 lines of code
- **Express Middleware** — Automatic HTTP request tracing and metric collection
- **Alerting Engine** — Configurable rules for error rate, latency, and throughput thresholds
- **Buffered Ingestion** — High-throughput collector with configurable batch flushing
- **Zero External Dependencies** — Uses SQLite for storage — no Redis, Kafka, or Postgres required
- **Docker Ready** — Single container deployment with persistent storage

## Architecture

```
┌──────────────────┐     ┌──────────────────────────────────────┐
│   Your App       │     │          TraceStack Server           │
│                  │     │                                      │
│  ┌────────────┐  │     │  ┌──────────┐  ┌──────────────────┐ │
│  │ @tracestack│──┼────▶│  │ Collector │──│ SQLite Database  │ │
│  │    /sdk    │  │POST │  │ Service   │  │  - traces        │ │
│  └────────────┘  │/api/│  └──────┬───┘  │  - metrics       │ │
│                  │ingest│         │      │  - events        │ │
└──────────────────┘     │         ▼      │  - aggregations  │ │
                         │  ┌──────────┐  └──────────────────┘ │
┌──────────────────┐     │  │WebSocket │                       │
│    Dashboard     │◀────┼──│ Server   │  ┌──────────────────┐ │
│   (React SPA)    │ ws  │  └──────────┘  │  Aggregator      │ │
│                  │     │                │  Service          │ │
│  - Charts        │     │  ┌──────────┐  └──────────────────┘ │
│  - Trace viewer  │◀────┼──│ REST API │                       │
│  - Alerts        │ GET │  │ /api/*   │  ┌──────────────────┐ │
│  - Settings      │     │  └──────────┘  │  Alerting        │ │
└──────────────────┘     │                │  Engine           │ │
                         │                └──────────────────┘ │
                         └──────────────────────────────────────┘
```

## Quick Start

### Prerequisites

- **Node.js** >= 18.0.0
- **npm** >= 9.0.0

### 1. Clone & Install

```bash
git clone https://github.com/onuroluc/tracestack.git
cd tracestack
npm install
```

### 2. Start the Server

```bash
# Development mode (auto-reload)
npm run dev

# Or build and run production
npm run build
npm run start -w packages/server
```

The server starts at `http://localhost:3899` and the dashboard at `http://localhost:5173`.

### 3. Send Test Data

```bash
# Seed the database with sample data
node scripts/seed.mjs
```

### 4. Open the Dashboard

Navigate to [http://localhost:5173](http://localhost:5173) to see the real-time dashboard.

## SDK Usage

### Installation

```bash
npm install @tracestack/sdk
```

### Basic Setup

```typescript
import { TraceStack } from '@tracestack/sdk';

const ts = new TraceStack({
  serverUrl: 'http://localhost:3899',
  apiKey: 'ts_dev_key_12345',
  serviceName: 'my-api',
});

ts.start();
```

### Manual Tracing

```typescript
// Trace an async operation
const user = await ts.tracer.trace('db.findUser', async (ctx) => {
  return await db.users.findById(userId);
});

// Nested spans
await ts.tracer.trace('handleRequest', async (parentCtx) => {
  await ts.tracer.trace('db.query', async (childCtx) => {
    // Automatically linked as child span
    return await db.query('SELECT * FROM users');
  }, { metadata: { query: 'SELECT * FROM users' } });
});
```

### Express Middleware

```typescript
import express from 'express';
import { TraceStack, expressMiddleware } from '@tracestack/sdk';

const app = express();
const ts = new TraceStack({
  serverUrl: 'http://localhost:3899',
  apiKey: 'ts_dev_key_12345',
  serviceName: 'my-express-app',
});

ts.start();

// Automatically traces all HTTP requests
app.use(expressMiddleware(ts.tracer, ts.metrics));

app.get('/api/users', async (req, res) => {
  const users = await db.users.findAll();
  res.json(users);
});
```

### Custom Metrics

```typescript
// Counter
ts.metrics.increment('user.signup', 1, { plan: 'pro' });

// Gauge
ts.metrics.gauge('connections.active', 42);

// Histogram (e.g., response times)
ts.metrics.histogram('payment.processing_ms', 234.5, { provider: 'stripe' });

// Time an operation
const result = await ts.metrics.time('db.query', async () => {
  return await db.query('...');
}, { table: 'users' });
```

### Custom Events

```typescript
await ts.event('deploy', 'Deployed v1.2.3 to production', 'info', {
  version: '1.2.3',
  commit: 'abc123',
});
```

## Docker Deployment

```bash
# Build and run with Docker Compose
docker-compose up -d

# Or build manually
docker build -t tracestack .
docker run -d -p 3899:3899 -v tracestack-data:/data tracestack
```

## API Reference

### Ingest Endpoint

```
POST /api/ingest
Header: x-tracestack-key: <api-key>
```

```json
{
  "spans": [{
    "traceId": "abc123",
    "spanId": "span1",
    "serviceName": "my-api",
    "operation": "GET /users",
    "durationMs": 150.5,
    "error": false,
    "startedAt": "2026-01-01T00:00:00.000Z",
    "endedAt": "2026-01-01T00:00:00.150Z"
  }],
  "metrics": [{
    "serviceName": "my-api",
    "name": "http.requests.total",
    "value": 1,
    "type": "counter",
    "timestamp": "2026-01-01T00:00:00.000Z"
  }],
  "events": [{
    "serviceName": "my-api",
    "type": "deploy",
    "message": "v1.2.3",
    "level": "info",
    "timestamp": "2026-01-01T00:00:00.000Z"
  }]
}
```

### Query Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Server health check |
| `GET` | `/api/services` | List all tracked services |
| `GET` | `/api/traces` | Query traces with filters |
| `GET` | `/api/traces/:traceId` | Get trace detail with span tree |
| `GET` | `/api/metrics` | Query raw metrics |
| `GET` | `/api/metrics/overview` | Aggregated service overview |
| `GET` | `/api/metrics/timeseries` | Time-bucketed metrics |
| `GET` | `/api/events` | Query events |
| `WS`  | `/ws` | Real-time WebSocket stream |

### Query Parameters

**Traces:**
- `service` — Filter by service name
- `operation` — Filter by operation
- `minDuration` / `maxDuration` — Duration range (ms)
- `error` — `true` to show only errors
- `from` / `to` — ISO 8601 time range
- `limit` / `offset` — Pagination

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `TRACESTACK_PORT` | `3899` | Server port |
| `TRACESTACK_HOST` | `0.0.0.0` | Bind address |
| `TRACESTACK_DB_PATH` | `./tracestack.db` | SQLite database path |
| `TRACESTACK_API_KEYS` | `ts_dev_key_12345` | Comma-separated API keys |
| `TRACESTACK_CORS_ORIGINS` | `http://localhost:5173` | Allowed CORS origins |
| `TRACESTACK_RETENTION_DAYS` | `30` | Data retention period |
| `LOG_LEVEL` | `info` | Log level (debug/info/warn/error) |

## Project Structure

```
tracestack/
├── packages/
│   ├── server/          # Express API + WebSocket + SQLite
│   │   ├── src/
│   │   │   ├── database/     # Schema, migrations, queries
│   │   │   ├── routes/       # REST API endpoints
│   │   │   ├── services/     # Collector, aggregator, alerting
│   │   │   ├── middleware/   # Auth, rate limit, validation
│   │   │   ├── websocket/    # Real-time streaming
│   │   │   └── utils/        # Logger, error classes
│   │   └── tests/
│   ├── sdk/             # Client SDK for instrumenting apps
│   │   ├── src/
│   │   │   ├── tracer.ts     # Span management
│   │   │   ├── metrics.ts    # Counter/gauge/histogram
│   │   │   ├── transport.ts  # HTTP transport with retries
│   │   │   └── middleware/   # Express & fetch auto-instrumentation
│   │   └── tests/
│   └── dashboard/       # React SPA
│       └── src/
│           ├── components/   # Charts, trace viewer, layout
│           ├── pages/        # Dashboard, Traces, Alerts, Settings
│           ├── hooks/        # WebSocket, data fetching
│           └── stores/       # Zustand state management
├── Dockerfile
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Node.js, Express, TypeScript |
| **Database** | SQLite (better-sqlite3, WAL mode) |
| **Real-time** | WebSocket (ws) |
| **Frontend** | React 18, TypeScript, Vite |
| **Styling** | Tailwind CSS |
| **Charts** | Recharts |
| **State** | Zustand |
| **Validation** | Zod |
| **Testing** | Vitest, Supertest |
| **CI/CD** | GitHub Actions |
| **Container** | Docker, multi-stage build |

## Development

```bash
# Install all dependencies
npm install

# Run server + dashboard in dev mode
npm run dev

# Run tests
npm test

# Build everything
npm run build
```

## License

MIT © [Onur Oluc](https://github.com/onuroluc)
