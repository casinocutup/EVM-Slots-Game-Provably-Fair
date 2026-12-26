# Architecture

```text
Player wallet / demo UI
        │
        ▼
   SlotMachine  ──request──►  RandomOracle
        ▲                         │
        │                         │ fulfill(preimage)
        └──── onRandomness ───────┘
                                  ▲
                                  │
                           Operator fulfiller
```

## Contracts

- `RandomOracle.sol` — hash-chain commitment, FIFO requests, keccak random word.
- `SlotMachine.sol` — bets, bankroll reservation, settlement, pull payments, timeout refunds.
- `libraries/SlotMath.sol` — strips, paylines, evaluation. Pure functions only.

## Off-chain

- `src/` — TypeScript mirror of the oracle and slot math. This is the verifier.
- `scripts/` — chain generation, deploy, fulfill, verify, RTP simulation.
- `frontend/` — demo mode (local chain) and on-chain mode (injected wallet).

## Settlement path

1. `placeBet` checks stake, limits, and available bankroll.
2. Stake is added to `houseBankroll`; `maxPayout` is reserved.
3. Oracle assigns the next request id and chain index.
4. Fulfiller reveals the matching preimage.
5. Oracle checks the hash, advances the commitment, and calls `onRandomness`.
6. Slot math derives stops and payout. Winnings move to `credits`.
7. Player calls `claim()`.

If step 4 does not happen within one hour, the player calls `refundExpired`.
The request is marked expired. The fulfiller must still reveal that chain step
so later requests stay aligned with the published commitment sequence.

## Trust boundaries

The owner can pause the machine, rotate an exhausted chain when no requests are
open, and withdraw **unreserved** bankroll. The owner cannot rewrite a settled
grid. The fulfiller can stall, but cannot forge a preimage that opens the
current commitment.
