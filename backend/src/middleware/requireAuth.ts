import type { Request, Response, NextFunction } from 'express';
import { verifyWalletToken } from '../utils/jwt.js';

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'missing_bearer_token' });
    return;
  }
  const token = h.slice(7);
  const wallet = verifyWalletToken(token);
  if (!wallet) {
    res.status(401).json({ error: 'invalid_token' });
    return;
  }
  req.walletAddress = wallet;
  next();
}
