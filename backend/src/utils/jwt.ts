import jwt, { JwtPayload, type SignOptions } from 'jsonwebtoken';
import { config } from '../config.js';

interface WalletJwtPayload extends JwtPayload {
  typ?: string;
}

export function signWalletToken(walletAddress: string): string {
  return jwt.sign(
    { sub: walletAddress, typ: 'wallet' },
    config.jwtSecret,
    { expiresIn: config.jwtExpires } as SignOptions
  );
}

export function verifyWalletToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret) as WalletJwtPayload;
    if (payload.typ !== 'wallet' || typeof payload.sub !== 'string') return null;
    return payload.sub;
  } catch {
    return null;
  }
}
