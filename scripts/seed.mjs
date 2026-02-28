#!/usr/bin/env node

/**
 * Seed script — populates TraceStack with realistic demo data.
 * Run: node scripts/seed.mjs
 *
 * Make sure the server is running first: npm run dev:server
 */

const SERVER_URL = process.env.TRACESTACK_URL ?? 'http://localhost:3899';
const API_KEY = process.env.TRACESTACK_API_KEY ?? 'ts_dev_key_12345';

const SERVICES = ['api-gateway', 'user-service', 'order-service', 'payment-service', 'notification-service'];

const OPERATIONS = {
  'api-gateway': ['GET /api/users', 'GET /api/orders', 'POST /api/orders', 'GET /api/products', 'POST /api/auth/login', 'GET /api/health'],
  'user-service': ['db.findUser', 'db.createUser', 'db.updateUser', 'cache.get', 'cache.set', 'validateToken'],
  'order-service': ['db.createOrder', 'db.findOrders', 'db.updateOrderStatus', 'calculateTotal', 'validateInventory'],
  'payment-service': ['stripe.createCharge', 'stripe.refund', 'validateCard', 'processWebhook', 'db.saveTransaction'],
  'notification-service': ['sendEmail', 'sendSMS', 'sendPush', 'template.render', 'queue.publish'],
};

function randomId(len = 16) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function randomDuration(base, variance) {
  return Math.max(1, base + (Math.random() - 0.5) * variance * 2);
}

function generateTrace(minutesAgo) {
  const traceId = randomId(16);
  const service = SERVICES[Math.floor(Math.random() * SERVICES.length)];
  const ops = OPERATIONS[service];
  const operation = ops[Math.floor(Math.random() * ops.length)];
  const isError = Math.random() < 0.08; // 8% error rate
  const startTime = new Date(Date.now() - minutesAgo * 60 * 1000 + Math.random() * 60000);

  const baseDuration = service === 'payment-service' ? 300 : service === 'api-gateway' ? 50 : 100;
  const duration = randomDuration(baseDuration, baseDuration * 0.8);

  const rootSpan = {
    traceId,
    spanId: randomId(16),
    serviceName: service,
    operation,
    durationMs: Math.round(duration * 100) / 100,
    statusCode: isError ? (Math.random() < 0.5 ? 500 : 503) : 200,
    error: isError,
    startedAt: startTime.toISOString(),
    endedAt: new Date(startTime.getTime() + duration).toISOString(),
    metadata: {
      'http.method': operation.split(' ')[0] ?? 'INTERNAL',
      'http.url': operation,
      environment: 'production',
    },
  };

  const spans = [rootSpan];

  // Add 1-3 child spans
  const childCount = Math.floor(Math.random() * 3) + 1;
  let childStart = startTime.getTime() + 2;

  for (let i = 0; i < childCount; i++) {
    const childService = SERVICES[Math.floor(Math.random() * SERVICES.length)];
    const childOps = OPERATIONS[childService];
    const childOp = childOps[Math.floor(Math.random() * childOps.length)];
    const childDuration = randomDuration(duration * 0.3, duration * 0.2);

    spans.push({
      traceId,
      spanId: randomId(16),
      parentSpanId: rootSpan.spanId,
      serviceName: childService,
      operation: childOp,
      durationMs: Math.round(childDuration * 100) / 100,
      statusCode: isError && i === 0 ? 500 : 200,
      error: isError && i === 0,
      startedAt: new Date(childStart).toISOString(),
      endedAt: new Date(childStart + childDuration).toISOString(),
    });

    childStart += childDuration + 1;
  }

  return spans;
}

function generateMetrics(minutesAgo) {
  const timestamp = new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
  const metrics = [];

  for (const service of SERVICES) {
    metrics.push({
      serviceName: service,
      name: 'http.requests.total',
      value: Math.floor(Math.random() * 100) + 10,
      type: 'counter',
      tags: { service },
      timestamp,
    });

    metrics.push({
      serviceName: service,
      name: 'system.cpu.usage',
      value: Math.round((20 + Math.random() * 60) * 100) / 100,
      type: 'gauge',
      tags: { service },
      timestamp,
    });

    metrics.push({
      serviceName: service,
      name: 'system.memory.usage_mb',
      value: Math.round((128 + Math.random() * 384) * 100) / 100,
      type: 'gauge',
      tags: { service },
      timestamp,
    });
  }

  return metrics;
}

async function send(payload) {
  const response = await fetch(`${SERVER_URL}/api/ingest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-tracestack-key': API_KEY,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

async function seed() {
  console.log('🌱 Seeding TraceStack with demo data...');
  console.log(`   Server: ${SERVER_URL}`);
  console.log('');

  // Check server health
  try {
    const health = await fetch(`${SERVER_URL}/api/health`);
    if (!health.ok) throw new Error('Server not healthy');
    console.log('✅ Server is healthy');
  } catch {
    console.error('❌ Cannot connect to server. Make sure it\'s running: npm run dev:server');
    process.exit(1);
  }

  let totalSpans = 0;
  let totalMetrics = 0;

  // Generate data for the last 2 hours in batches
  const TOTAL_MINUTES = 120;
  const BATCH_SIZE = 10; // minutes per batch

  for (let batchStart = TOTAL_MINUTES; batchStart > 0; batchStart -= BATCH_SIZE) {
    const spans = [];
    const metrics = [];

    for (let m = batchStart; m > Math.max(batchStart - BATCH_SIZE, 0); m--) {
      // 5-15 traces per minute
      const traceCount = Math.floor(Math.random() * 10) + 5;
      for (let t = 0; t < traceCount; t++) {
        spans.push(...generateTrace(m));
      }

      // Metrics every minute
      metrics.push(...generateMetrics(m));
    }

    try {
      await send({ spans, metrics });
      totalSpans += spans.length;
      totalMetrics += metrics.length;
      const progress = Math.round(((TOTAL_MINUTES - batchStart + BATCH_SIZE) / TOTAL_MINUTES) * 100);
      process.stdout.write(`\r   Progress: ${progress}% | Spans: ${totalSpans} | Metrics: ${totalMetrics}`);
    } catch (err) {
      console.error(`\n❌ Batch failed:`, err.message);
    }
  }

  // Send a few events
  await send({
    events: [
      {
        serviceName: 'api-gateway',
        type: 'deploy',
        message: 'Deployed api-gateway v2.4.1 to production',
        level: 'info',
        metadata: { version: '2.4.1', commit: 'a1b2c3d' },
        timestamp: new Date(Date.now() - 30 * 60000).toISOString(),
      },
      {
        serviceName: 'payment-service',
        type: 'alert',
        message: 'Stripe API latency spike detected (p95: 2.3s)',
        level: 'warn',
        timestamp: new Date(Date.now() - 15 * 60000).toISOString(),
      },
      {
        serviceName: 'user-service',
        type: 'error',
        message: 'Database connection pool exhausted (max: 20)',
        level: 'error',
        metadata: { connections: 20, waiting: 8 },
        timestamp: new Date(Date.now() - 5 * 60000).toISOString(),
      },
    ],
  });

  console.log('\n');
  console.log(`✅ Seeding complete!`);
  console.log(`   📊 ${totalSpans} spans across ${SERVICES.length} services`);
  console.log(`   📈 ${totalMetrics} metric data points`);
  console.log(`   📋 3 events`);
  console.log('');
  console.log('   Open the dashboard: http://localhost:5173');
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
