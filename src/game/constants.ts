export const REELS = 5;
export const ROWS = 3;
export const LINES = 20;
export const STRIP_LEN = 32;

export const SYMBOL = {
  CHERRY: 0,
  LEMON: 1,
  ORANGE: 2,
  PLUM: 3,
  BELL: 4,
  BAR: 5,
  SEVEN: 6,
  WILD: 7,
  SCATTER: 8,
} as const;

export type SymbolId = (typeof SYMBOL)[keyof typeof SYMBOL];

export const SYMBOL_META: Record<
  SymbolId,
  { id: SymbolId; key: string; label: string; short: string }
> = {
  0: { id: 0, key: "cherry", label: "Cherry", short: "CH" },
  1: { id: 1, key: "lemon", label: "Lemon", short: "LM" },
  2: { id: 2, key: "orange", label: "Orange", short: "OR" },
  3: { id: 3, key: "plum", label: "Plum", short: "PL" },
  4: { id: 4, key: "bell", label: "Bell", short: "BL" },
  5: { id: 5, key: "bar", label: "Bar", short: "BR" },
  6: { id: 6, key: "seven", label: "Seven", short: "77" },
  7: { id: 7, key: "wild", label: "Wild", short: "WD" },
  8: { id: 8, key: "scatter", label: "Scatter", short: "SC" },
};

/** Packed reel strips. Index 0 is the first stop. Length is 32 on every reel. */
export const REEL_STRIPS: readonly (readonly SymbolId[])[] = [
  [6, 7, 8, 5, 4, 3, 2, 1, 3, 4, 2, 1, 5, 1, 2, 0, 3, 4, 1, 0, 0, 2, 1, 5, 3, 4, 0, 2, 1, 0, 0, 0],
  [6, 7, 8, 5, 4, 3, 3, 2, 2, 4, 1, 1, 5, 3, 2, 1, 0, 4, 1, 3, 0, 2, 1, 5, 0, 4, 3, 2, 1, 0, 0, 0],
  [6, 7, 8, 5, 4, 3, 3, 2, 2, 4, 1, 1, 5, 3, 2, 1, 6, 4, 0, 3, 1, 2, 0, 5, 0, 4, 3, 2, 1, 0, 0, 0],
  [6, 7, 8, 5, 4, 3, 3, 2, 2, 4, 1, 1, 3, 1, 2, 0, 6, 4, 5, 3, 1, 2, 1, 0, 0, 4, 3, 2, 1, 0, 0, 0],
  [6, 7, 8, 5, 4, 3, 2, 1, 3, 4, 2, 1, 5, 1, 2, 0, 3, 4, 1, 0, 0, 2, 1, 5, 3, 4, 0, 2, 1, 0, 0, 0],
] as const;

/** Row index per reel for each of the 20 paylines. 0 = top, 1 = middle, 2 = bottom. */
export const PAYLINES: readonly (readonly [number, number, number, number, number])[] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [0, 2, 0, 2, 0],
];

/** Line-bet multipliers. Index is match count. */
export const LINE_PAY: Record<number, readonly number[]> = {
  0: [0, 0, 2, 9, 24, 55],
  1: [0, 0, 0, 12, 28, 75],
  2: [0, 0, 0, 15, 36, 95],
  3: [0, 0, 0, 19, 46, 120],
  4: [0, 0, 0, 25, 70, 190],
  5: [0, 0, 0, 38, 110, 380],
  6: [0, 0, 0, 55, 230, 900],
  7: [0, 0, 0, 90, 380, 1800],
};

export const SCATTER_PAY = [0, 0, 0, 2, 10, 50] as const;

export const DOMAIN_LABEL = "EVM_SLOTS_RANDOM_ORACLE_V1";

/** Monte Carlo estimate over 5,000,000 uniform spins at 20 lines. */
export const TARGET_RTP_PERCENT = 96.08;
export const TARGET_HIT_RATE_PERCENT = 52.63;

export const MIN_LINE_BET_WEI = 10n ** 14n; // 0.0001 ETH
export const MAX_LINE_BET_WEI = 10n ** 16n; // 0.01 ETH
