import { Router } from 'express';
import { randomBytes } from 'crypto';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { PublicKey } from '@solana/web3.js';
import { Nonce } from '../models/Nonce.js';
import { User } from '../models/User.js';
import { signWalletToken } from '../utils/jwt.js';

const router = Router();

const NONCE_TTL_MS = 10 * 60 * 1000;

function buildSignMessage(nonce: string): string {
  return `Solana Lottery Casino\nSign in with wallet.\nNonce: ${nonce}`;
}

router.post('/nonce', async (req, res) => {
  try {
    const { walletAddress } = (req.body ?? {}) as { walletAddress?: string };
    if (!walletAddress || typeof walletAddress !== 'string') {
      res.status(400).json({ error: 'walletAddress_required' });
      return;
    }
    let pk: PublicKey;
    try {
      pk = new PublicKey(walletAddress);
    } catch {
      res.status(400).json({ error: 'invalid_wallet' });
      return;
    }
    const addr = pk.toBase58();
    const nonce = cryptoRandomNonce();
    const expiresAt = new Date(Date.now() + NONCE_TTL_MS);
    await Nonce.findOneAndUpdate(
      { walletAddress: addr },
      { walletAddress: addr, nonce, expiresAt },
      { upsert: true }
    );
    const message = buildSignMessage(nonce);
    res.json({ walletAddress: addr, message, nonce });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.post('/verify', async (req, res) => {
  try {
    const { walletAddress, signature } = (req.body ?? {}) as {
      walletAddress?: string;
      signature?: string;
    };
    if (!walletAddress || !signature || typeof signature !== 'string') {
      res.status(400).json({ error: 'walletAddress_and_signature_required' });
      return;
    }
    let pk: PublicKey;
    try {
      pk = new PublicKey(walletAddress);
    } catch {
      res.status(400).json({ error: 'invalid_wallet' });
      return;
    }
    const addr = pk.toBase58();
    const row = await Nonce.findOne({ walletAddress: addr });
    if (!row || new Date(row.expiresAt) < new Date()) {
      res.status(401).json({ error: 'nonce_expired_or_missing' });
      return;
    }
    const message = buildSignMessage(row.nonce);
    const msgBytes = new TextEncoder().encode(message);
    let sigBytes: Uint8Array;
    try {
      sigBytes = bs58.decode(signature);
    } catch {
      res.status(400).json({ error: 'invalid_signature_encoding' });
      return;
    }
    const pubBytes = pk.toBytes();
    const ok = nacl.sign.detached.verify(msgBytes, sigBytes, pubBytes);
    if (!ok) {
      res.status(401).json({ error: 'bad_signature' });
      return;
    }
    await Nonce.deleteOne({ _id: row._id });
    await User.findOneAndUpdate(
      { walletAddress: addr },
      { walletAddress: addr, lastLoginAt: new Date() },
      { upsert: true }
    );
    const token = signWalletToken(addr);
    res.json({ token, walletAddress: addr });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

function cryptoRandomNonce(): string {
  return randomBytes(16).toString('hex');
}

export default router;
