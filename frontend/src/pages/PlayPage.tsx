import { useEffect, useState, useCallback } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import {
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import {
  getCurrentRound,
  getPublicConfig,
  submitTicket,
  AUTH_TOKEN_KEY,
  type CurrentRoundDto,
} from '../api/client';
import { useSession } from '../context/WalletSessionProvider';

function lamportsToSol(l: string | undefined): string {
  const n = Number(l);
  if (!Number.isFinite(n)) return '—';
  return (n / LAMPORTS_PER_SOL).toFixed(4);
}

export default function PlayPage() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const { isAuthenticated, signIn } = useSession();
  const [treasury, setTreasury] = useState<string | null>(null);
  const [round, setRound] = useState<CurrentRoundDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoadError(null);
    try {
      const [cfg, cur] = await Promise.all([getPublicConfig(), getCurrentRound()]);
      setTreasury(cfg.treasuryPublicKey);
      setRound(cur.round);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'load_failed');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 15_000);
    return () => clearInterval(t);
  }, [refresh]);

  async function buyTicket() {
    if (!publicKey || !sendTransaction) {
      setStatus('Connect your wallet first.');
      return;
    }
    if (!isAuthenticated) {
      setStatus('Sign in with your wallet (message signature).');
      try {
        await signIn();
      } catch {
        return;
      }
    }
    if (!round?.id || !treasury) {
      setStatus('No active round or treasury config.');
      return;
    }
    const price = BigInt(round.ticketPriceLamports);
    setBusy(true);
    setStatus(null);
    try {
      const to = new PublicKey(treasury);
      const ix = SystemProgram.transfer({
        fromPubkey: publicKey,
        toPubkey: to,
        lamports: price,
      });
      const tx = new Transaction().add(ix);
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash('confirmed');
      tx.recentBlockhash = blockhash;
      tx.feePayer = publicKey;
      const sig = await sendTransaction(tx, connection, {
        skipPreflight: false,
      });
      await connection.confirmTransaction(
        { signature: sig, blockhash, lastValidBlockHeight },
        'confirmed'
      );
      const jwt = localStorage.getItem(AUTH_TOKEN_KEY);
      await submitTicket(jwt, round.id, sig);
      setStatus(`Ticket confirmed. Tx: ${sig.slice(0, 8)}…`);
      await refresh();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Purchase failed');
    } finally {
      setBusy(false);
    }
  }

  const closesAt = round?.closesAt ? new Date(round.closesAt) : null;
  const open = Boolean(
    round &&
      round.status === 'open' &&
      round.soldCount < round.maxTickets &&
      (!closesAt || closesAt > new Date())
  );

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: '1.75rem' }}>Current round</h1>
      <p style={{ color: 'var(--muted)', maxWidth: 640, lineHeight: 1.5 }}>
        Pay the ticket price in SOL to the house treasury. The backend verifies
        your on-chain transfer, then mints your ticket. Draw runs after the round
        closes or sells out (operator triggers draw via admin API).
      </p>

      {loadError && (
        <p style={{ color: 'var(--danger)' }}>Could not load: {loadError}</p>
      )}

      {!round && !loadError && <p>No open round. Ask the operator to bootstrap.</p>}

      {round && (
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: '1.25rem',
            marginTop: '1rem',
          }}
        >
          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              gap: '0.35rem 1.25rem',
              margin: 0,
            }}
          >
            <dt style={{ color: 'var(--muted)' }}>Round</dt>
            <dd style={{ margin: 0 }}>#{round.roundNumber}</dd>
            <dt style={{ color: 'var(--muted)' }}>Ticket price</dt>
            <dd style={{ margin: 0 }}>{lamportsToSol(round.ticketPriceLamports)} SOL</dd>
            <dt style={{ color: 'var(--muted)' }}>Tickets</dt>
            <dd style={{ margin: 0 }}>
              {round.soldCount} / {round.maxTickets}
            </dd>
            <dt style={{ color: 'var(--muted)' }}>Prize pool</dt>
            <dd style={{ margin: 0 }}>{lamportsToSol(round.prizePoolLamports)} SOL</dd>
            <dt style={{ color: 'var(--muted)' }}>Closes</dt>
            <dd style={{ margin: 0 }}>{closesAt ? closesAt.toLocaleString() : '—'}</dd>
            <dt style={{ color: 'var(--muted)' }}>Treasury</dt>
            <dd style={{ margin: 0, wordBreak: 'break-all', fontSize: '0.85rem' }}>
              {treasury || '—'}
            </dd>
          </dl>

          <button
            type="button"
            onClick={() => void buyTicket()}
            disabled={busy || !open}
            style={{
              marginTop: '1.25rem',
              padding: '0.65rem 1.25rem',
              borderRadius: 8,
              border: 'none',
              background: open
                ? 'linear-gradient(135deg, var(--accent), var(--accent-dim))'
                : '#444',
              color: '#fff',
              fontWeight: 600,
              cursor: busy || !open ? 'not-allowed' : 'pointer',
              opacity: open ? 1 : 0.6,
            }}
          >
            {busy ? 'Processing…' : open ? 'Buy 1 ticket' : 'Round closed'}
          </button>
        </div>
      )}

      {status && (
        <p style={{ marginTop: '1rem', color: 'var(--muted)' }}>{status}</p>
      )}
    </div>
  );
}
