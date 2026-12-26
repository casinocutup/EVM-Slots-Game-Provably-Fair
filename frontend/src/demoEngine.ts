import { keccak256 } from "@core/crypto/keccak";
import { bytesToHex, hexToBytes, randomBytes32 } from "@core/crypto/bytes";
import { buildHashChain, deriveRandomWord } from "@core/oracle/randomOracle";
import { evaluateSpin, type SpinEvaluation } from "@core/game/slotMath";

export interface DemoSession {
  hashes: string[];
  nextIndex: number;
  nonce: number;
  player: string;
}

export interface DemoSpinRecord {
  requestId: number;
  nonce: number;
  previousCommitment: string;
  preimage: string;
  clientSeed: string;
  randomWord: string;
  evaluation: SpinEvaluation;
  lineBet: bigint;
  lines: number;
}

const DEMO_PLAYER = "0x000000000000000000000000000000000000dEaD";

export function createDemoSession(length = 256): DemoSession {
  const chain = buildHashChain(bytesToHex(randomBytes32()), length, keccak256);
  return {
    hashes: chain.hashes,
    nextIndex: 1,
    nonce: 0,
    player: DEMO_PLAYER,
  };
}

export function currentCommitment(session: DemoSession): string {
  return session.hashes[session.nextIndex - 1];
}

export function playDemoSpin(
  session: DemoSession,
  clientSeed: string,
  lines: number,
  lineBet: bigint,
): { session: DemoSession; record: DemoSpinRecord } {
  if (session.nextIndex >= session.hashes.length) {
    throw new Error("Demo hash chain exhausted. Start a new session.");
  }
  const previousCommitment = currentCommitment(session);
  const preimage = session.hashes[session.nextIndex];
  const nonce = session.nonce + 1;
  const requestId = nonce;
  const randomWord = deriveRandomWord(
    {
      preimage,
      clientSeed,
      player: session.player,
      nonce,
      requestId,
    },
    keccak256,
  );
  const evaluation = evaluateSpin(hexToBytes(randomWord), lines, lineBet, keccak256);
  return {
    session: {
      ...session,
      nextIndex: session.nextIndex + 1,
      nonce,
    },
    record: {
      requestId,
      nonce,
      previousCommitment,
      preimage,
      clientSeed,
      randomWord,
      evaluation,
      lineBet,
      lines,
    },
  };
}
