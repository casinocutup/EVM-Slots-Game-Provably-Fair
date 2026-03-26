import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { useWallet } from '@solana/wallet-adapter-react';
import { useSession } from '../context/WalletSessionProvider';

const navStyle = (active: boolean) => ({
  color: active ? 'var(--text)' : 'var(--muted)',
  textDecoration: 'none',
  fontWeight: active ? 600 : 500,
  padding: '0.35rem 0.75rem',
  borderRadius: 6,
  background: active ? 'var(--surface)' : 'transparent',
});

export default function Layout({ children }: { children: ReactNode }) {
  const { connected } = useWallet();
  const { isAuthenticated, signIn, authLoading, signOut } = useSession();

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '1.25rem' }}>
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.5rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <Link to="/" style={{ textDecoration: 'none', color: 'var(--text)' }}>
          <strong style={{ fontSize: '1.15rem', letterSpacing: '-0.02em' }}>
            Solana Lottery
          </strong>
        </Link>
        <nav style={{ display: 'flex', gap: '0.25rem', flex: 1 }}>
          <NavLink to="/" end style={({ isActive }) => navStyle(isActive)}>
            Play
          </NavLink>
          <NavLink to="/tickets" style={({ isActive }) => navStyle(isActive)}>
            My tickets
          </NavLink>
          <NavLink to="/history" style={({ isActive }) => navStyle(isActive)}>
            History
          </NavLink>
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {connected && !isAuthenticated && (
            <button
              type="button"
              onClick={() => signIn().catch(() => {})}
              disabled={authLoading}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
                cursor: authLoading ? 'wait' : 'pointer',
              }}
            >
              {authLoading ? 'Signing…' : 'Sign in'}
            </button>
          )}
          {connected && isAuthenticated && (
            <button
              type="button"
              onClick={signOut}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'transparent',
                color: 'var(--muted)',
                cursor: 'pointer',
              }}
            >
              Sign out
            </button>
          )}
          <WalletMultiButton />
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
