import {
  useMemo,
  useCallback,
  useState,
  useEffect,
  createContext,
  useContext,
  type ReactNode,
} from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-wallets';
import { useWallet } from '@solana/wallet-adapter-react';
import bs58 from 'bs58';
import { fetchNonce, verifyAuth, AUTH_TOKEN_KEY } from '../api/client';

import '@solana/wallet-adapter-react-ui/styles.css';

export type SessionState = {
  token: string | null;
  walletAddress: string | null;
  connected: boolean;
  authLoading: boolean;
  authError: string | null;
  signIn: () => Promise<string>;
  signOut: () => void;
  isAuthenticated: boolean;
};

const SessionContext = createContext<SessionState | null>(null);

function InnerSession({ children }: { children: ReactNode }) {
  const { publicKey, signMessage, connected } = useWallet();
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(AUTH_TOKEN_KEY));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const walletAddress = publicKey?.toBase58() ?? null;

  useEffect(() => {
    if (!connected || !walletAddress) {
      setToken(null);
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  }, [connected, walletAddress]);

  const signIn = useCallback(async () => {
    if (!publicKey || !signMessage) {
      throw new Error('wallet_not_ready');
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { message } = await fetchNonce(publicKey.toBase58());
      const encoded = new TextEncoder().encode(message);
      const sig = await signMessage(encoded);
      const signature = bs58.encode(sig);
      const { token: jwt } = await verifyAuth(publicKey.toBase58(), signature);
      localStorage.setItem(AUTH_TOKEN_KEY, jwt);
      setToken(jwt);
      return jwt;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'sign_in_failed';
      setAuthError(msg);
      throw e;
    } finally {
      setAuthLoading(false);
    }
  }, [publicKey, signMessage]);

  const signOut = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
  }, []);

  const value = useMemo(
    (): SessionState => ({
      token,
      walletAddress,
      connected: Boolean(connected),
      authLoading,
      authError,
      signIn,
      signOut,
      isAuthenticated: Boolean(token && walletAddress),
    }),
    [token, walletAddress, connected, authLoading, authError, signIn, signOut]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function WalletSessionProvider({ children }: { children: ReactNode }) {
  const endpoint =
    import.meta.env.VITE_SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  const wallets = useMemo(() => [new PhantomWalletAdapter()], []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <InnerSession>{children}</InnerSession>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession outside provider');
  return ctx;
}
