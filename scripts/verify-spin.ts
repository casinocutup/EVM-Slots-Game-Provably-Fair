import { keccak256 } from "../src/crypto/keccak";
import { verifySpin } from "../src/verify/verifySpin";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env ${name}`);
  return value;
}

async function main() {
  const result = verifySpin(
    {
      previousCommitment: required("PREVIOUS_COMMITMENT"),
      preimage: required("PREIMAGE"),
      clientSeed: required("CLIENT_SEED"),
      player: required("PLAYER"),
      nonce: BigInt(required("NONCE")),
      requestId: BigInt(required("REQUEST_ID")),
      lines: Number(process.env.LINES ?? "20"),
      lineBet: BigInt(required("LINE_BET_WEI")),
      expectedRandomWord: process.env.RANDOM_WORD,
      expectedPayout: process.env.PAYOUT_WEI ? BigInt(process.env.PAYOUT_WEI) : undefined,
      expectedStops: process.env.STOPS ? process.env.STOPS.split(",").map(Number) : undefined,
    },
    keccak256,
  );

  console.log(
    JSON.stringify(
      {
        ok: result.ok,
        commitmentOk: result.commitmentOk,
        randomWord: result.randomWord,
        randomWordOk: result.randomWordOk,
        stops: result.evaluation.stops,
        payout: result.evaluation.payout.toString(),
        scatterCount: result.evaluation.scatterCount,
        lineWins: result.evaluation.lineWins,
        payoutOk: result.payoutOk,
        stopsOk: result.stopsOk,
      },
      null,
      2,
    ),
  );

  if (!result.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
