import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ethers, network } from "hardhat";

async function main() {
  const deployment = JSON.parse(
    readFileSync(resolve(__dirname, "..", "deployments", `${network.name}.json`), "utf8"),
  ) as { randomOracle: string };
  const chain = JSON.parse(readFileSync(resolve(__dirname, "..", "secrets", "hash-chain.json"), "utf8")) as {
    hashes: string[];
  };

  const oracle = await ethers.getContractAt("RandomOracle", deployment.randomOracle);
  const requestId = await oracle.nextFulfillId();
  const request = await oracle.getRequest(requestId);
  if (request.consumer === ethers.ZeroAddress) {
    console.log(`No pending request at id ${requestId}`);
    return;
  }

  const preimage = chain.hashes[Number(request.chainIndex)];
  if (!preimage) {
    throw new Error(`Hash chain exhausted at index ${request.chainIndex}`);
  }

  const tx = await oracle.fulfill(requestId, preimage);
  const receipt = await tx.wait();
  console.log(`Fulfilled request ${requestId} in ${receipt?.hash}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
