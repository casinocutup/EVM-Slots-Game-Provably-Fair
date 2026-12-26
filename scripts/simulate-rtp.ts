import { keccak256 } from "../src/crypto/keccak";
import { evaluateSpin } from "../src/game/slotMath";
import { bytesToHex } from "../src/crypto/bytes";

const spins = Number(process.env.SPINS ?? "200000");
const lines = 20;
const lineBet = 1n;
let wagered = 0n;
let paid = 0n;
let hits = 0;

for (let i = 0; i < spins; i++) {
  const word = keccak256(new TextEncoder().encode(`rtp-${i}`));
  const result = evaluateSpin(word, lines, lineBet, keccak256);
  wagered += BigInt(lines) * lineBet;
  paid += result.payout;
  if (result.payout > 0n) hits++;
}

const rtp = Number((paid * 10000n) / wagered) / 100;
console.log(
  JSON.stringify(
    {
      spins,
      rtpPercent: rtp,
      hitRatePercent: (hits / spins) * 100,
      sampleWord: bytesToHex(keccak256(new TextEncoder().encode("rtp-0"))),
    },
    null,
    2,
  ),
);
