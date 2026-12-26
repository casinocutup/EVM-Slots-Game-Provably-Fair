# Game math

Oracle Reels is a 5-reel, 3-row, 20-line video slot.

## Symbols

| Id | Symbol  | Role |
|----|---------|------|
| 0  | Cherry  | Pays 2/3/4/5 of a kind |
| 1  | Lemon   | Pays 3/4/5 |
| 2  | Orange  | Pays 3/4/5 |
| 3  | Plum    | Pays 3/4/5 |
| 4  | Bell    | Pays 3/4/5 |
| 5  | Bar     | Pays 3/4/5 |
| 6  | Seven   | Pays 3/4/5 |
| 7  | Wild    | Substitutes for every symbol except scatter |
| 8  | Scatter | Pays anywhere; 3/4/5 scatters pay 2× / 10× / 50× total bet |

Line wins pay left to right. If a wild run and a substituted symbol both pay,
the higher multiplier is used.

## Paytable (× line bet)

| Symbol | 2 | 3 | 4 | 5 |
|--------|---|---|---|---|
| Cherry | 2 | 9 | 24 | 55 |
| Lemon  | – | 12 | 28 | 75 |
| Orange | – | 15 | 36 | 95 |
| Plum   | – | 19 | 46 | 120 |
| Bell   | – | 25 | 70 | 190 |
| Bar    | – | 38 | 110 | 380 |
| Seven  | – | 55 | 230 | 900 |
| Wild   | – | 90 | 380 | 1800 |

## Strips

Every reel has 32 stops. Frequencies:

| Reel | Cherry | Lemon | Orange | Plum | Bell | Bar | Seven | Wild | Scatter |
|------|--------|-------|--------|------|------|-----|-------|------|---------|
| 0    | 7 | 6 | 5 | 4 | 4 | 3 | 1 | 1 | 1 |
| 1    | 6 | 6 | 5 | 5 | 4 | 3 | 1 | 1 | 1 |
| 2    | 6 | 5 | 5 | 5 | 4 | 3 | 2 | 1 | 1 |
| 3    | 6 | 6 | 5 | 5 | 4 | 2 | 2 | 1 | 1 |
| 4    | 7 | 6 | 5 | 4 | 4 | 3 | 1 | 1 | 1 |

The exact stop order is in `src/game/constants.ts` and `contracts/libraries/SlotMath.sol`.

## Measured return

A 5,000,000-spin Monte Carlo with uniform independent stops produced:

- **RTP ≈ 96.08%**
- **Hit rate ≈ 52.63%**

Re-run with `npm run simulate-rtp`. Monte Carlo error shrinks as `SPINS` grows.

## Limits

- Line bet: 0.0001 ETH to 0.01 ETH
- Lines: 1 to 20
- Maximum payout reserved per spin: `1800 × lines × lineBet`
- One pending spin per player
