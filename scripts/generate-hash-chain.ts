import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ethers } from "ethers";
import { keccak256 } from "../src/crypto/keccak";
import { buildHashChain } from "../src/oracle/randomOracle";

const length = Number(process.env.CHAIN_LENGTH ?? "4096");
const terminalSeed = process.env.TERMINAL_SEED ?? ethers.hexlify(ethers.randomBytes(32));
const chain = buildHashChain(terminalSeed, length, keccak256);

const secretsDir = resolve(__dirname, "..", "secrets");
mkdirSync(secretsDir, { recursive: true });

const secretPath = resolve(secretsDir, "hash-chain.json");
writeFileSync(
  secretPath,
  JSON.stringify(
    {
      warning: "SECRET. Do not commit. Reveals must be published in order, starting at index 1.",
      length,
      commitment: chain.hashes[0],
      terminalSeed: chain.terminalSeed,
      hashes: chain.hashes,
    },
    null,
    2,
  ),
);

const publicPath = resolve(__dirname, "..", "deployments", "commitment.json");
mkdirSync(resolve(__dirname, "..", "deployments"), { recursive: true });
writeFileSync(
  publicPath,
  JSON.stringify(
    {
      commitment: chain.hashes[0],
      length,
      note: "Publish this commitment before accepting bets. First reveal is hashes[1] from the secret chain.",
    },
    null,
    2,
  ),
);

console.log(`Commitment: ${chain.hashes[0]}`);
console.log(`Secret chain written to ${secretPath}`);
console.log(`Public commitment written to ${publicPath}`);
