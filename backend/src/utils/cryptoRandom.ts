import crypto from 'crypto';

/** Uniform integer in [0, maxExclusive) using rejection sampling. */
export function randomUintBelow(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('randomUintBelow: maxExclusive must be a positive integer');
  }
  const max = 0x1_0000_0000;
  const limit = Math.floor(max / maxExclusive) * maxExclusive;
  let x: number;
  do {
    x = crypto.randomBytes(4).readUInt32BE(0);
  } while (x >= limit);
  return x % maxExclusive;
}
