# EVM Slots Provably Fair

Production-oriented 5×3 video slot for EVM chains. Outcomes are derived from a
**keccak-256 random oracle**: the house commits to a hash chain, the player
supplies a client seed, and anyone can recompute every reel stop after the
reveal.

For technical support, questions, or collaboration opportunities, feel free to contact me at [gmail: landitshark127@gmail.com, telegram: https://t.me/cutupcasino].

## Features

- Commit-reveal hash-chain oracle with in-order fulfillment
- Player client seed mixed into every random word
- On-chain 20-line slot evaluation with wilds and scatters
- Bankroll reservation so accepted bets remain payable
- Pull-payment claims and a one-hour oracle timeout refund
- Independent verifier that does not trust the UI
- Demo mode that runs the same math without a wallet
- Target RTP ≈ 96.08% (see `docs/GAME_MATH.md`)

## Requirements

- Node.js 18+
- npm

Dependencies are declared but **not installed** in this drop. Install them
locally before compiling or running.

## Quick start

```bash
npm install
npx hardhat compile
npx hardhat test
```

Local chain and deployment:

```bash
npx hardhat node
npm run generate-chain
npm run deploy:local
npm run fulfill:local
npm run keeper:local
```

Front end:

```bash
npm run frontend
```

Demo mode works immediately. For on-chain mode, copy the deployed addresses into
`.env` as `VITE_SLOT_MACHINE_ADDRESS` and `VITE_RANDOM_ORACLE_ADDRESS`.

## How a spin is verified

1. Read the commitment that was published before the bet.
2. After settlement, take the revealed preimage, client seed, player, nonce, and request id.
3. Check `keccak256(preimage) == previousCommitment`.
4. Recompute

   `randomWord = keccak256(abi.encode(domain, preimage, clientSeed, player, nonce, requestId))`

5. Derive stops with `keccak256(abi.encode(randomWord, reel)) & 31` and evaluate the paytable.

CLI:

```bash
PREVIOUS_COMMITMENT=0x... \
PREIMAGE=0x... \
CLIENT_SEED=0x... \
PLAYER=0x... \
NONCE=1 \
REQUEST_ID=1 \
LINE_BET_WEI=100000000000000 \
npm run verify-spin
```

## Project layout

```text
contracts/           Solidity oracle, slot machine, libraries, mocks
src/                 Shared TypeScript math, oracle, and verifier
test/                Hardhat tests
scripts/             Deploy, fulfill, verify, RTP simulation
frontend/            React UI (demo + on-chain)
docs/                Protocol, math, architecture, security
```

## Documentation

- [Provably fair protocol](docs/PROVABLY_FAIR.md)
- [Game math](docs/GAME_MATH.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security notes](docs/SECURITY.md)

## Operator notes

- Generate the hash chain offline and publish only the tip.
- Keep `secrets/hash-chain.json` out of git.
- Fund `SlotMachine` before opening betting; each spin reserves `1800 × lines × lineBet`.
- Run the fulfiller promptly. Players can refund after one hour, but later
  requests still wait for the missing chain step.

## Responsible play

18+ only. Offer this software only where chance games are lawful. Provable
fairness shows that a result was not altered after the bet; it does not remove
the house edge or the risk of loss.

## Contact Information

- Gmail: landitshark127@gmail.com
- Telegram: https://t.me/cutupcasino
