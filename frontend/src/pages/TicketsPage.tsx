import { useEffect, useState, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { getMyTickets, AUTH_TOKEN_KEY, type MyTicketRow } from '../api/client';
import { useSession } from '../context/WalletSessionProvider';

function roundLabel(t: MyTicketRow): string {
  const r = t.roundId;
  if (r && typeof r === 'object' && 'roundNumber' in r) {
    return String(r.roundNumber ?? '?');
  }
  return '?';
}

export default function TicketsPage() {
  const { connected } = useWallet();
  const { isAuthenticated, signIn, authLoading } = useSession();
  const [tickets, setTickets] = useState<MyTicketRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const t = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!t) {
      setTickets([]);
      return;
    }
    setError(null);
    try {
      const data = await getMyTickets(t);
      setTickets(data.tickets || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'load_failed');
      setTickets([]);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) void load();
    else setTickets([]);
  }, [isAuthenticated, load]);

  if (!connected) {
    return <p style={{ color: 'var(--muted)' }}>Connect your wallet to view tickets.</p>;
  }

  if (!isAuthenticated) {
    return (
      <div>
        <p style={{ color: 'var(--muted)' }}>Sign in to load your tickets.</p>
        <button
          type="button"
          onClick={() => signIn().catch(() => {})}
          disabled={authLoading}
          style={{
            marginTop: '0.5rem',
            padding: '0.5rem 1rem',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            cursor: authLoading ? 'wait' : 'pointer',
          }}
        >
          {authLoading ? 'Signing…' : 'Sign in'}
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>My tickets</h1>
      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
      {tickets.length === 0 && !error && (
        <p style={{ color: 'var(--muted)' }}>No tickets yet.</p>
      )}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {tickets.map((t) => (
          <li
            key={t._id}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: '0.85rem 1rem',
              marginBottom: '0.65rem',
            }}
          >
            <div style={{ fontWeight: 600 }}>
              Round #{roundLabel(t)} — ticket #{t.ticketNumber}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: 4 }}>
              {t.purchaseTxSignature}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
