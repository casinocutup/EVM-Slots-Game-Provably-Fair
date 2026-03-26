import { useEffect, useState } from 'react';
import { getRounds, type RoundSummary } from '../api/client';
import { LAMPORTS_PER_SOL } from '@solana/web3.js';

function lamportsToSol(l: string | undefined): string {
  const n = Number(l);
  if (!Number.isFinite(n)) return '—';
  return (n / LAMPORTS_PER_SOL).toFixed(4);
}

export default function HistoryPage() {
  const [rounds, setRounds] = useState<RoundSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getRounds(50);
        if (!cancelled) setRounds(data.rounds || []);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'load_failed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Round history</h1>
      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--muted)' }}>
              <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                #
              </th>
              <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                Status
              </th>
              <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                Sold
              </th>
              <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                Pool (SOL)
              </th>
              <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                Winner
              </th>
            </tr>
          </thead>
          <tbody>
            {rounds.map((r) => (
              <tr key={r._id}>
                <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                  {r.roundNumber}
                </td>
                <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                  {r.status}
                </td>
                <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                  {r.soldCount}/{r.maxTickets}
                </td>
                <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
                  {lamportsToSol(r.prizePoolLamports)}
                </td>
                <td
                  style={{
                    padding: '0.5rem',
                    borderBottom: '1px solid var(--border)',
                    wordBreak: 'break-all',
                    maxWidth: 220,
                  }}
                >
                  {r.winnerWallet || '—'}
                  {r.winningTicketNumber != null && (
                    <span style={{ color: 'var(--muted)' }}>
                      {' '}
                      (ticket #{r.winningTicketNumber})
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
