import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ethers, network } from "hardhat";

/**
 * Polls the oracle and fulfills the next request in order.
 * Run against a live node: npx hardhat run scripts/keeper.ts --network localhost
 */
async function main() {
  const deployment = JSON.parse(
    readFileSync(resolve(__dirname, "..", "deployments", `${network.name}.json`), "utf8"),
  ) as { randomOracle: string };
  const chain = JSON.parse(readFileSync(resolve(__dirname, "..", "secrets", "hash-chain.json"), "utf8")) as {
    hashes: string[];
  };

  const oracle = await ethers.getContractAt("RandomOracle", deployment.randomOracle);
  const intervalMs = Number(process.env.KEEPER_INTERVAL_MS ?? "2000");

  console.log(`Keeper watching ${deployment.randomOracle} on ${network.name}`);

  for (;;) {
    const requestId = await oracle.nextFulfillId();
    const request = await oracle.getRequest(requestId);
    if (request.consumer !== ethers.ZeroAddress && !request.fulfilled) {
      const preimage = chain.hashes[Number(request.chainIndex)];
      if (!preimage) {
        throw new Error(`Hash chain exhausted at index ${request.chainIndex}`);
      }
      const tx = await oracle.fulfill(requestId, preimage);
      await tx.wait();
      console.log(`Fulfilled request ${requestId}`);
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, intervalMs));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
