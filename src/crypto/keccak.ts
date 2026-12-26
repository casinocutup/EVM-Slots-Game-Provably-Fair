import { keccak_256 } from "@noble/hashes/sha3";

/** Ethereum Keccak-256 (not NIST SHA3-256). */
export function keccak256(data: Uint8Array): Uint8Array {
  return keccak_256(data);
}
