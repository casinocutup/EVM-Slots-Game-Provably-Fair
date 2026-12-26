import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { ethers, network } from "hardhat";
import { keccak256 } from "../src/crypto/keccak";
import { buildHashChain } from "../src/oracle/randomOracle";

async function loadOrCreateChain() {
  const secretPath = resolve(__dirname, "..", "secrets", "hash-chain.json");
  if (existsSync(secretPath)) {
    return JSON.parse(readFileSync(secretPath, "utf8")) as {
      commitment: string;
      hashes: string[];
    };
  }

  const length = Number(process.env.CHAIN_LENGTH ?? "4096");
  const terminalSeed = ethers.hexlify(ethers.randomBytes(32));
  const chain = buildHashChain(terminalSeed, length, keccak256);
  mkdirSync(resolve(__dirname, "..", "secrets"), { recursive: true });
  writeFileSync(
    secretPath,
    JSON.stringify(
      {
        warning: "SECRET. Do not commit.",
        length,
        commitment: chain.hashes[0],
        terminalSeed: chain.terminalSeed,
        hashes: chain.hashes,
      },
      null,
      2,
    ),
  );
  return chain;
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const fulfiller = process.env.FULFILLER_ADDRESS ?? deployer.address;
  const chain = await loadOrCreateChain();

  const oracle = await (await ethers.getContractFactory("RandomOracle")).deploy(
    deployer.address,
    fulfiller,
    chain.commitment,
  );
  await oracle.waitForDeployment();

  const slots = await (await ethers.getContractFactory("SlotMachine")).deploy(
    deployer.address,
    await oracle.getAddress(),
  );
  await slots.waitForDeployment();

  await (await oracle.setConsumer(await slots.getAddress(), true)).wait();

  const bankroll = process.env.INITIAL_BANKROLL_ETH ?? "10";
  await (await slots.depositBankroll({ value: ethers.parseEther(bankroll) })).wait();

  const deployment = {
    network: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployer: deployer.address,
    fulfiller,
    commitment: chain.commitment,
    randomOracle: await oracle.getAddress(),
    slotMachine: await slots.getAddress(),
    initialBankrollEth: bankroll,
  };

  const outDir = resolve(__dirname, "..", "deployments");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, `${network.name}.json`), JSON.stringify(deployment, null, 2));

  console.log(JSON.stringify(deployment, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
