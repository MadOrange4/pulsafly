import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initDatabase, closeDatabase } from '../src/database/index.js';
import { CollectorService } from '../src/services/collector.js';
import path from 'path';
import fs from 'fs';

const TEST_DB_PATH = path.join(import.meta.dirname ?? '.', 'test.db');

describe('API Routes', () => {
  let app: ReturnType<typeof createApp>;
  let collector: CollectorService;

  beforeEach(() => {
    initDatabase(TEST_DB_PATH);
    collector = new CollectorService(100, 60000);
    collector.start();
    app = createApp(collector);
  });

  afterEach(() => {
    collector.stop();
    closeDatabase();
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.unlinkSync(TEST_DB_PATH);
    }
  });

  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
      expect(res.body.version).toBe('1.0.0');
      expect(res.body).toHaveProperty('uptime');
      expect(res.body).toHaveProperty('memory');
    });
  });

  describe('POST /api/ingest', () => {
    it('should reject without API key', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .send({ spans: [] });
      expect(res.status).toBe(401);
    });

    it('should accept valid span data', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('x-tracestack-key', 'ts_dev_key_12345')
        .send({
          spans: [
            {
              traceId: 'trace-001',
              spanId: 'span-001',
              serviceName: 'test-service',
              operation: 'GET /api/users',
              durationMs: 125.5,
              error: false,
              startedAt: '2026-01-01T00:00:00.000Z',
              endedAt: '2026-01-01T00:00:00.125Z',
            },
          ],
        });

      expect(res.status).toBe(202);
      expect(res.body.status).toBe('accepted');
      expect(res.body.spansIngested).toBe(1);
    });

    it('should accept metric data', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('x-tracestack-key', 'ts_dev_key_12345')
        .send({
          metrics: [
            {
              serviceName: 'test-service',
              name: 'http.requests.total',
              value: 42,
              type: 'counter',
              timestamp: '2026-01-01T00:00:00.000Z',
            },
          ],
        });

      expect(res.status).toBe(202);
      expect(res.body.metricsIngested).toBe(1);
    });

    it('should reject invalid data', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('x-tracestack-key', 'ts_dev_key_12345')
        .send({
          spans: [{ invalid: true }],
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/traces', () => {
    it('should return empty traces initially', async () => {
      const res = await request(app)
        .get('/api/traces')
        .set('x-tracestack-key', 'ts_dev_key_12345');

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.count).toBe(0);
    });
  });

  describe('GET /api/services', () => {
    it('should return service list', async () => {
      const res = await request(app)
        .get('/api/services')
        .set('x-tracestack-key', 'ts_dev_key_12345');

      expect(res.status).toBe(200);
      expect(res.body.data).toBeInstanceOf(Array);
    });
  });
});
