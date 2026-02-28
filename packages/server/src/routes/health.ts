import { Router, Request, Response } from 'express';
import { getConnectedClients } from '../websocket/index.js';
import { getDatabase } from '../database/index.js';

const router = Router();

router.get('/health', (_req: Request, res: Response) => {
  const db = getDatabase();
  let dbStatus = 'ok';

  try {
    db.prepare('SELECT 1').get();
  } catch {
    dbStatus = 'error';
  }

  const uptime = process.uptime();

  res.json({
    status: dbStatus === 'ok' ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    uptime: Math.round(uptime),
    database: dbStatus,
    wsClients: getConnectedClients(),
    memory: {
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    },
  });
});

export default router;
