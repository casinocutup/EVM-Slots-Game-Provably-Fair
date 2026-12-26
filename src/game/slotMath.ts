import {
  LINE_PAY,
  LINES,
  PAYLINES,
  REEL_STRIPS,
  REELS,
  ROWS,
  SCATTER_PAY,
  STRIP_LEN,
  SYMBOL,
  type SymbolId,
} from "./constants";

export type Stops = [number, number, number, number, number];
export type WindowGrid = SymbolId[][]; // [reel][row]

export interface LineWin {
  line: number;
  multiplier: number;
  symbols: SymbolId[];
}

export interface SpinEvaluation {
  stops: Stops;
  window: WindowGrid;
  lineWins: LineWin[];
  lineWin: bigint;
  scatterCount: number;
  scatterWin: bigint;
  payout: bigint;
}

export function symbolAt(reel: number, index: number): SymbolId {
  return REEL_STRIPS[reel][index & 31] as SymbolId;
}

export function deriveStops(randomWord: Uint8Array, keccak256: (data: Uint8Array) => Uint8Array): Stops {
  const stops: number[] = [];
  for (let reel = 0; reel < REELS; reel++) {
    const encoded = abiEncodeWordAndUint(randomWord, reel);
    const hashed = keccak256(encoded);
    // Low 5 bits of the uint256 are the low 5 bits of the last byte.
    const value = hashed[31] & 31;
    stops.push(value);
  }
  return stops as Stops;
}

/**
 * ABI encode `(bytes32 randomWord, uint256 reel)` the same way Solidity does:
 * two 32-byte words, reel in the second word.
 */
export function abiEncodeWordAndUint(randomWord: Uint8Array, value: number): Uint8Array {
  if (randomWord.length !== 32) {
    throw new Error("randomWord must be 32 bytes");
  }
  const out = new Uint8Array(64);
  out.set(randomWord, 0);
  out[63] = value & 0xff;
  return out;
}

export function buildWindow(stops: Stops): WindowGrid {
  const window: WindowGrid = [];
  for (let reel = 0; reel < REELS; reel++) {
    const stop = stops[reel];
    window.push([
      symbolAt(reel, (stop + 31) & 31),
      symbolAt(reel, stop),
      symbolAt(reel, (stop + 1) & 31),
    ]);
  }
  return window;
}

export function linePay(symbol: number, count: number): number {
  if (count < 2 || count > 5) return 0;
  return LINE_PAY[symbol]?.[count] ?? 0;
}

export function scatterPay(scatterCount: number): number {
  if (scatterCount >= 5) return SCATTER_PAY[5];
  return SCATTER_PAY[scatterCount] ?? 0;
}

export function evaluateLine(symbols: readonly number[]): number {
  let wildRun = 0;
  while (wildRun < 5 && symbols[wildRun] === SYMBOL.WILD) wildRun++;

  let base: number | null = null;
  let count = 0;
  for (let i = 0; i < 5; i++) {
    const s = symbols[i];
    if (s === SYMBOL.SCATTER) break;
    if (s === SYMBOL.WILD) {
      count++;
      continue;
    }
    if (base === null) {
      base = s;
      count++;
      continue;
    }
    if (s === base) {
      count++;
      continue;
    }
    break;
  }

  const wildPay = wildRun >= 3 ? linePay(SYMBOL.WILD, wildRun) : 0;
  let subPay = 0;
  if (base !== null && count >= 2) {
    subPay = linePay(base, count);
  } else if (base === null && wildRun >= 3) {
    subPay = linePay(SYMBOL.WILD, wildRun);
  }
  return Math.max(wildPay, subPay);
}

export function evaluateSpin(
  randomWord: Uint8Array,
  lines: number,
  lineBet: bigint,
  keccak256: (data: Uint8Array) => Uint8Array,
): SpinEvaluation {
  if (lines < 1 || lines > LINES) {
    throw new Error("lines must be between 1 and 20");
  }
  const stops = deriveStops(randomWord, keccak256);
  const window = buildWindow(stops);
  const lineWins: LineWin[] = [];
  let lineWin = 0n;

  for (let line = 0; line < lines; line++) {
    const symbols = PAYLINES[line].map((row, reel) => window[reel][row]) as SymbolId[];
    const multiplier = evaluateLine(symbols);
    if (multiplier > 0) {
      lineWins.push({ line, multiplier, symbols });
      lineWin += BigInt(multiplier) * lineBet;
    }
  }

  let scatterCount = 0;
  for (let reel = 0; reel < REELS; reel++) {
    for (let row = 0; row < ROWS; row++) {
      if (window[reel][row] === SYMBOL.SCATTER) scatterCount++;
    }
  }

  const totalBet = lineBet * BigInt(lines);
  const scatterWin = BigInt(scatterPay(scatterCount)) * totalBet;
  return {
    stops,
    window,
    lineWins,
    lineWin,
    scatterCount,
    scatterWin,
    payout: lineWin + scatterWin,
  };
}

export function maxPayout(lines: number, lineBet: bigint): bigint {
  return BigInt(linePay(SYMBOL.WILD, 5)) * BigInt(lines) * lineBet;
}

export function stopsFromWindowSeed(stops: number[]): Stops {
  if (stops.length !== 5) throw new Error("expected 5 stops");
  return stops.map((s) => s & 31) as Stops;
}

export { STRIP_LEN };
