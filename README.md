# Solana Lottery (backend + React + MongoDB)

A full-stack **lottery-style** game on Solana **without an on-chain lottery program**. The stack is **TypeScript** end to end: **Node.js** (Express) + **React** (Vite). Players pay the house **treasury** with a normal SOL transfer; the backend verifies the transaction via **web3.js**, records **tickets** and **rounds** in **MongoDB**, and an operator runs **draw** and optional **payout** through admin HTTP APIs.

## Features

- **Wallet connect** (Phantom) and **Sign-in with Solana**: ed25519 message signature → JWT session.
- **Current round**: ticket price, cap, closing time, prize pool (sum of verified payments).
- **Buy ticket**: client builds `SystemProgram.transfer` to treasury; after confirmation, backend validates the signature and creates a unique ticket (one purchase tx = one ticket).
- **Draw**: cryptographically uniform winner selection among tickets; closes round and opens the next.
- **Payout** (optional): treasury secret in env lets the server send the accumulated pool to the winner.
- **Player UI**: play, my tickets, round history.
- **Admin API**: bootstrap, create round (when none open), draw, payout, health.

## Repository layout

| Path | Role |
|------|------|
| `backend/` | TypeScript Express API (`src/`), compiles to `dist/` |
| `frontend/` | TypeScript React + Vite + Solana Wallet Adapter |

## Prerequisites

- Node.js 18+
- MongoDB
- A Solana **treasury** keypair funded on the cluster you use (e.g. devnet)
- Phantom (or compatible) wallet for players on the same cluster

## Configuration

1. Copy [`.env.example`](.env.example) values into `backend/.env` and `frontend/.env` as described in that file.
2. Set `TREASURY_PUBLIC_KEY` to the public key that receives ticket SOL.
3. Set `ADMIN_API_KEY` and keep it secret; all `/api/admin/*` routes require header `x-admin-key: <ADMIN_API_KEY>`.
4. Optionally set `TREASURY_SECRET_KEY` (base58 **secret** of treasury) to enable automated winner payouts. **Never commit real secrets.**

## Install and run

From `backend/` and `frontend/` respectively (after copying env files):

```bash
npm install
```

**Backend**

```bash
cd backend
npm run dev
```

`npm run dev` uses [tsx](https://github.com/privatenumber/tsx) to run `src/index.ts` with watch mode. For production, run `npm run build` then `npm start` (executes `dist/index.js`).

**Frontend** (dev server proxies `/api` to `http://localhost:4000` per `frontend/vite.config.ts`)

```bash
cd frontend
npm run dev
```

Optional static analysis: `npm run typecheck` (runs `tsc --noEmit`).

Open the printed local URL (default `http://localhost:5173`). Connect wallet → **Sign in** → **Buy 1 ticket**.

## Operator workflow

1. **First launch**: if the database has no rounds, the server creates **round #1** using `DEFAULT_*` env values.
2. While the round is **open**, players buy tickets (transfers verified on RPC).
3. When **`closesAt`** is reached **or** `maxTickets` is sold, run draw:

   `POST /api/admin/draw/<roundMongoId>`

   Header: `x-admin-key: <ADMIN_API_KEY>`

   Response includes the winning wallet and ticket number; a **new open round** is created automatically.

4. **Pay the winner** (optional):

   `POST /api/admin/payout/<closedRoundMongoId>`

   Requires `TREASURY_SECRET_KEY` and sufficient treasury SOL (pool + fees).

Other admin endpoints:

- `POST /api/admin/bootstrap` — ensure at least one round exists (idempotent).
- `POST /api/admin/rounds` — create a round only if **no** round is currently `open` (body: `ticketPriceLamports`, `maxTickets`, `durationHours`).
- `GET /api/admin/health` — reports whether treasury payout key is configured.

## Security notes

- **Trust model**: the house controls draw and payouts; there is **no** on-chain randomness or escrow. This matches a **custodial / backend-run** lottery.
- **JWT**: protect `JWT_SECRET`; tokens prove wallet possession for API actions like registering a ticket.
- **Replay**: each purchase transaction signature is stored **unique**; the same tx cannot mint two tickets.
- **Production**: use HTTPS, strong `ADMIN_API_KEY`, rate limiting, and monitoring; consider holding treasury keys in a KMS or offline signer instead of raw env.

## API summary (player)

| Method | Path | Auth |
|--------|------|------|
| POST | `/api/auth/nonce` | — |
| POST | `/api/auth/verify` | — |
| GET | `/api/lottery/public-config` | — |
| GET | `/api/lottery/current` | — |
| GET | `/api/lottery/rounds` | — |
| GET | `/api/lottery/rounds/:roundNumber` | — |
| POST | `/api/lottery/ticket` | Bearer JWT |
| GET | `/api/lottery/my-tickets` | Bearer JWT |

## 📧 Support

- telegram: https://t.me/CasinoCutup
- twitter:  https://x.com/CasinoCutup
