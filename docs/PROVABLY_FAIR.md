# Provably fair protocol

Oracle Reels treats Keccak-256 as a random oracle. The operator cannot change a
result after the player has bet, and the player cannot compute the result before
the operator reveals the next hash-chain preimage.

## Roles

- **Operator / fulfiller** holds the secret hash chain and reveals one preimage per request.
- **Player** chooses a `clientSeed` and places the bet.
- **RandomOracle** stores the current commitment and enforces in-order reveals.
- **SlotMachine** escrows the stake, reserves the maximum payout, and settles the grid.

## Hash chain

1. Sample a terminal seed `h_n`.
2. Compute `h_{i} = keccak256(h_{i+1})` down to `h_0`.
3. Publish `h_0` as the on-chain commitment **before** any bets.
4. The first fulfillment reveals `h_1`. Anyone checks `keccak256(h_1) == h_0`.
5. The commitment advances to `h_1`. The next reveal is `h_2`, and so on.

Because each preimage is the unique opening of the previous commitment (under
collision resistance), the operator cannot substitute a different seed after
seeing the player's bet.

## Random word

```text
randomWord = keccak256(abi.encode(
  keccak256("EVM_SLOTS_RANDOM_ORACLE_V1"),
  preimage,
  clientSeed,
  player,
  nonce,
  requestId
))
```

The client seed is mandatory and non-zero. The player therefore contributes
entropy; the operator cannot precompute a result that depends only on values
the house controls.

## Reel stops

For reel `i` in `{0,1,2,3,4}`:

```text
stop_i = uint256(keccak256(abi.encode(randomWord, i))) & 31
```

Strip length is 32, a power of two, so the bitmask is unbiased.

`stop_i` is the middle row. The top row is `(stop_i - 1) mod 32` and the bottom
row is `(stop_i + 1) mod 32`.

## Verification checklist

1. Confirm the revealed preimage hashes to the commitment that was live **before** the spin.
2. Recompute `randomWord` from domain, preimage, client seed, player, nonce, and request id.
3. Derive the five stops and rebuild the 5×3 window from the published strips.
4. Evaluate the active paylines and scatters with the published paytable.
5. Confirm the payout credited by `SlotMachine` matches that evaluation.

The CLI form is `npm run verify-spin` with the env vars listed in `scripts/verify-spin.ts`.

## What this does not prove

Provable fairness proves the outcome was fixed by the committed seed and the
published algorithm. It does not prove a particular RTP by itself. RTP is a
property of the reel strips and paytable, documented in `docs/GAME_MATH.md`.
