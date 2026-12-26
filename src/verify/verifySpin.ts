import { bytesToHex, hexToBytes } from "../crypto/bytes";
import { evaluateSpin, type SpinEvaluation } from "../game/slotMath";
import {
  deriveRandomWord,
  verifyReveal,
  type Keccak256,
  type OracleInputs,
} from "../oracle/randomOracle";

export interface VerifySpinInput extends OracleInputs {
  previousCommitment: string;
  lines: number;
  lineBet: bigint;
  expectedRandomWord?: string;
  expectedPayout?: bigint;
  expectedStops?: number[];
}

export interface VerifySpinResult {
  commitmentOk: boolean;
  randomWord: string;
  randomWordOk: boolean;
  evaluation: SpinEvaluation;
  payoutOk: boolean;
  stopsOk: boolean;
  ok: boolean;
}

export function verifySpin(input: VerifySpinInput, keccak256: Keccak256): VerifySpinResult {
  const commitmentOk = verifyReveal(input.previousCommitment, input.preimage, keccak256);
  const randomWord = deriveRandomWord(input, keccak256);
  const randomWordOk = input.expectedRandomWord
    ? randomWord.toLowerCase() === input.expectedRandomWord.toLowerCase()
    : true;
  const evaluation = evaluateSpin(hexToBytes(randomWord), input.lines, input.lineBet, keccak256);
  const payoutOk =
    input.expectedPayout === undefined ? true : evaluation.payout === input.expectedPayout;
  const stopsOk = input.expectedStops
    ? evaluation.stops.every((stop, i) => stop === input.expectedStops![i])
    : true;

  return {
    commitmentOk,
    randomWord,
    randomWordOk,
    evaluation,
    payoutOk,
    stopsOk,
    ok: commitmentOk && randomWordOk && payoutOk && stopsOk,
  };
}

export function formatWindow(evaluation: SpinEvaluation): string[][] {
  const rows: string[][] = [[], [], []];
  for (let row = 0; row < 3; row++) {
    for (let reel = 0; reel < 5; reel++) {
      rows[row].push(String(evaluation.window[reel][row]));
    }
  }
  return rows;
}

export function wordHex(bytes: Uint8Array): string {
  return bytesToHex(bytes);
}
