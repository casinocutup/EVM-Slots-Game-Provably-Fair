import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const key = req.headers['x-admin-key'];
  const keyStr = Array.isArray(key) ? key[0] : key;
  if (!config.adminApiKey || keyStr !== config.adminApiKey) {
    res.status(403).json({ error: 'forbidden' });
    return;
  }
  next();
}
