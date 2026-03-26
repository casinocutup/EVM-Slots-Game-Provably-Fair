import {
  Connection,
  PublicKey,
  Keypair,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import bs58 from 'bs58';
import { config } from '../config.js';

let connectionSingleton: Connection | null = null;

export function getConnection(): Connection {
  if (!connectionSingleton) {
    connectionSingleton = new Connection(config.solanaRpcUrl, 'confirmed');
  }
  return connectionSingleton;
}

export function getTreasuryPublicKey(): PublicKey {
  return new PublicKey(config.treasuryPublicKey);
}

export function getTreasuryKeypair(): Keypair | null {
  if (!config.treasurySecretKey) return null;
  const secret = bs58.decode(config.treasurySecretKey.trim());
  return Keypair.fromSecretKey(secret);
}

export type VerifyTransferResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Verifies a confirmed SOL transfer from `fromWallet` to treasury of at least `minLamports`.
 */
export async function verifyTreasuryIncomingTransfer(
  signature: string,
  fromWalletBase58: string,
  minLamports: number
): Promise<VerifyTransferResult> {
  const connection = getConnection();
  const treasury = getTreasuryPublicKey();
  const fromPk = new PublicKey(fromWalletBase58);

  const tx = await connection.getTransaction(signature, {
    commitment: 'confirmed',
    maxSupportedTransactionVersion: 0,
  });

  if (!tx?.meta || tx.meta.err) {
    return { ok: false, reason: 'transaction_failed_or_missing' };
  }

  const meta = tx.meta;
  const msg = tx.transaction.message;
  const keys = msg.getAccountKeys();
  const n = keys.length;
  const pre = meta.preBalances;
  const post = meta.postBalances;
  if (!pre || !post || pre.length < n || post.length < n) {
    return { ok: false, reason: 'balance_meta' };
  }

  let treasuryIdx = -1;
  let fromIdx = -1;
  for (let i = 0; i < n; i++) {
    const k = keys.get(i);
    if (!k) continue;
    if (k.equals(treasury)) treasuryIdx = i;
    if (k.equals(fromPk)) fromIdx = i;
  }
  if (treasuryIdx < 0 || fromIdx < 0) {
    return { ok: false, reason: 'accounts_not_in_transaction' };
  }

  const treasuryGain = post[treasuryIdx] - pre[treasuryIdx];
  const fromDelta = pre[fromIdx] - post[fromIdx];
  if (treasuryGain < minLamports) {
    return { ok: false, reason: 'insufficient_treasury_credit' };
  }
  if (fromDelta < minLamports) {
    return { ok: false, reason: 'sender_did_not_pay_enough' };
  }

  return { ok: true };
}

export type PayoutResult =
  | { ok: true; signature: string }
  | { ok: false; error: string };

/**
 * Sends prize SOL from treasury to winner. Requires TREASURY_SECRET_KEY.
 */
export async function sendPayout(
  toWalletBase58: string,
  lamports: bigint
): Promise<PayoutResult> {
  const kp = getTreasuryKeypair();
  if (!kp) {
    return { ok: false, error: 'treasury_secret_not_configured' };
  }
  const connection = getConnection();
  const to = new PublicKey(toWalletBase58);
  const ix = SystemProgram.transfer({
    fromPubkey: kp.publicKey,
    toPubkey: to,
    lamports,
  });
  const tx = new Transaction().add(ix);
  const sig = await sendAndConfirmTransaction(connection, tx, [kp], {
    commitment: 'confirmed',
  });
  return { ok: true, signature: sig };
}
