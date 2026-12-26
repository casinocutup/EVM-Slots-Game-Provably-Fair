import { DOMAIN_LABEL } from "../game/constants";
import {
  addressToBytes,
  bytesToHex,
  concatBytes,
  hexToBytes,
  padLeft32,
  uintToBytes32,
  utf8Bytes,
} from "../crypto/bytes";

export type Keccak256 = (data: Uint8Array) => Uint8Array;

export interface OracleInputs {
  preimage: string;
  clientSeed: string;
  player: string;
  nonce: bigint | number;
  requestId: bigint | number;
}

export function domainSeparator(keccak256: Keccak256): Uint8Array {
  return keccak256(utf8Bytes(DOMAIN_LABEL));
}

/** Matches `keccak256(abi.encodePacked(preimage))` for a bytes32 preimage. */
export function hashChainStep(preimageHex: string, keccak256: Keccak256): string {
  const preimage = hexToBytes(preimageHex);
  if (preimage.length !== 32) throw new Error("preimage must be 32 bytes");
  return bytesToHex(keccak256(preimage));
}

/**
 * Matches Solidity:
 * keccak256(abi.encode(DOMAIN, preimage, clientSeed, player, nonce, requestId))
 *
 * abi.encode layout:
 *  DOMAIN      bytes32
 *  preimage    bytes32
 *  clientSeed  bytes32
 *  player      address padded to 32
 *  nonce       uint64 padded to 32
 *  requestId   uint256
 */
export function deriveRandomWord(inputs: OracleInputs, keccak256: Keccak256): string {
  const encoded = concatBytes(
    domainSeparator(keccak256),
    hexToBytes(inputs.preimage),
    hexToBytes(inputs.clientSeed),
    padLeft32(addressToBytes(inputs.player)),
    uintToBytes32(inputs.nonce),
    uintToBytes32(inputs.requestId),
  );
  if (encoded.length !== 32 * 6) {
    throw new Error("unexpected abi.encode length");
  }
  return bytesToHex(keccak256(encoded));
}

export interface HashChain {
  /** Secret terminal seed. Never publish until the chain is retired. */
  terminalSeed: string;
  /** hashes[0] is the public commitment. hashes[i] = keccak256(hashes[i+1]) with hashes[n] = terminalSeed. */
  hashes: string[];
}

/**
 * Build a hash chain of `length` reveals.
 * Publish `hashes[0]`. The first fulfillment reveals `hashes[1]`.
 */
export function buildHashChain(terminalSeedHex: string, length: number, keccak256: Keccak256): HashChain {
  if (length < 1) throw new Error("chain length must be >= 1");
  const hashes = new Array<string>(length + 1);
  hashes[length] = bytesToHex(hexToBytes(terminalSeedHex));
  for (let i = length - 1; i >= 0; i--) {
    hashes[i] = hashChainStep(hashes[i + 1], keccak256);
  }
  return { terminalSeed: hashes[length], hashes };
}

export function verifyReveal(previousCommitment: string, preimage: string, keccak256: Keccak256): boolean {
  return hashChainStep(preimage, keccak256).toLowerCase() === previousCommitment.toLowerCase();
}
