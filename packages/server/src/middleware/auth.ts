import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';

const API_KEYS = new Set(
  (process.env.TRACESTACK_API_KEYS ?? 'ts_dev_key_12345').split(','),
);

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Health and docs endpoints are public
  if (req.path === '/health' || req.path === '/api/health') {
    next();
    return;
  }

  const apiKey = req.headers['x-tracestack-key'] as string | undefined;

  if (!apiKey || !API_KEYS.has(apiKey)) {
    logger.warn('Unauthorized request', { path: req.path, ip: req.ip });
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or missing API key. Set the x-tracestack-key header.',
    });
    return;
  }

  next();
}
