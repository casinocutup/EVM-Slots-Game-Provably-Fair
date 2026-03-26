const API_BASE = import.meta.env.VITE_API_BASE || '';

function authHeaders(token: string | undefined): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function fetchNonce(walletAddress: string): Promise<{
  walletAddress: string;
  message: string;
  nonce: string;
}> {
  const r = await fetch(`${API_BASE}/api/auth/nonce`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ walletAddress }),
  });
  const data = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(data.error || 'nonce_failed');
  return data as { walletAddress: string; message: string; nonce: string };
}

export async function verifyAuth(
  walletAddress: string,
  signature: string
): Promise<{ token: string; walletAddress: string }> {
  const r = await fetch(`${API_BASE}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ walletAddress, signature }),
  });
  const data = (await r.json().catch(() => ({}))) as { error?: string; token?: string; walletAddress?: string };
  if (!r.ok) throw new Error(data.error || 'verify_failed');
  return data as { token: string; walletAddress: string };
}

export async function getPublicConfig(): Promise<{ treasuryPublicKey: string }> {
  const r = await fetch(`${API_BASE}/api/lottery/public-config`);
  const data = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(data.error || 'config_failed');
  return data as { treasuryPublicKey: string };
}

export type CurrentRoundDto = {
  id: string;
  roundNumber: number;
  status: string;
  ticketPriceLamports: string;
  maxTickets: number;
  soldCount: number;
  closesAt: string;
  prizePoolLamports: string;
};

export async function getCurrentRound(): Promise<{ round: CurrentRoundDto | null }> {
  const r = await fetch(`${API_BASE}/api/lottery/current`);
  const data = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(data.error || 'current_failed');
  return data as { round: CurrentRoundDto | null };
}

export type RoundSummary = {
  _id: string;
  roundNumber: number;
  status: string;
  soldCount: number;
  maxTickets: number;
  prizePoolLamports?: string;
  winnerWallet?: string | null;
  winningTicketNumber?: number | null;
};

export async function getRounds(limit = 30): Promise<{ rounds: RoundSummary[] }> {
  const r = await fetch(`${API_BASE}/api/lottery/rounds?limit=${limit}`);
  const data = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(data.error || 'rounds_failed');
  return data as { rounds: RoundSummary[] };
}

export async function submitTicket(
  token: string | null,
  roundId: string,
  purchaseTxSignature: string
): Promise<unknown> {
  const r = await fetch(`${API_BASE}/api/lottery/ticket`, {
    method: 'POST',
    headers: authHeaders(token ?? undefined),
    body: JSON.stringify({ roundId, purchaseTxSignature }),
  });
  const data = (await r.json().catch(() => ({}))) as { error?: string; detail?: string };
  if (!r.ok) throw new Error(data.error || data.detail || 'ticket_failed');
  return data;
}

export type PopulatedRound = {
  roundNumber?: number;
  status?: string;
  closesAt?: string;
};

export type MyTicketRow = {
  _id: string;
  ticketNumber: number;
  purchaseTxSignature: string;
  roundId?: PopulatedRound | string;
};

export async function getMyTickets(
  token: string,
  roundId?: string
): Promise<{ tickets: MyTicketRow[] }> {
  const q = roundId ? `?roundId=${encodeURIComponent(roundId)}` : '';
  const r = await fetch(`${API_BASE}/api/lottery/my-tickets${q}`, {
    headers: authHeaders(token),
  });
  const data = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(data.error || 'my_tickets_failed');
  return data as { tickets: MyTicketRow[] };
}

export const AUTH_TOKEN_KEY = 'lottery_jwt';
