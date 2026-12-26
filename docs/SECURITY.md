# Security notes

## Randomness

- Entropy comes from a committed hash chain plus the player client seed.
- `blockhash`, `prevrandao`, and timestamps are not used as slot entropy.
- Keccak-256 is assumed to behave as a random oracle: preimage resistance hides
  future reveals; collision resistance binds the operator to the published tip.

## Funds

- Checks-effects-interactions and `ReentrancyGuard` on state-changing money paths.
- Winnings use pull payments (`claim`), not push transfers during settlement.
- Each pending spin reserves its maximum payout so the house cannot become
  unable to pay a jackpot it already accepted.
- Owner withdrawals cannot touch reserved bankroll or unclaimed player credits.

## Liveness

- Players can refund a stake if the oracle does not reveal within one hour.
- Fulfillment is strictly ordered. A stalled fulfiller blocks later requests
  until the outstanding preimage is revealed or the chain is rotated after
  every open request is closed.

## Operational hygiene

- Store `secrets/hash-chain.json` offline. Publish only `commitment`.
- Use a dedicated fulfiller key, not the owner key, in production.
- Rotate the chain before it is exhausted (`rotateCommitment`).
- Keep the TypeScript verifier and Solidity library in lockstep; CI tests both.

## Out of scope

This repository is a reference implementation. A real-money deployment still
needs an independent audit, jurisdiction-specific licensing, responsible-gambling
controls, key management, monitoring, and incident response.
