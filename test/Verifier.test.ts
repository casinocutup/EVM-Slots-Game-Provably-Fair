import { expect } from "chai";
import { ethers } from "hardhat";
import { keccak256 as nobleKeccak } from "../src/crypto/keccak";
import { buildHashChain } from "../src/oracle/randomOracle";
import { verifySpin } from "../src/verify/verifySpin";

describe("Verifier", () => {
  it("accepts a well-formed reveal and rejects a swapped preimage", async () => {
    const terminal = ethers.hexlify(ethers.randomBytes(32));
    const chain = buildHashChain(terminal, 4, nobleKeccak);
    const player = "0x00000000000000000000000000000000000000aa";
    const clientSeed = ethers.hexlify(ethers.randomBytes(32));

    const good = verifySpin(
      {
        previousCommitment: chain.hashes[0],
        preimage: chain.hashes[1],
        clientSeed,
        player,
        nonce: 1,
        requestId: 1,
        lines: 20,
        lineBet: 10n ** 14n,
      },
      nobleKeccak,
    );
    expect(good.ok).to.equal(true);

    const bad = verifySpin(
      {
        previousCommitment: chain.hashes[0],
        preimage: chain.hashes[2],
        clientSeed,
        player,
        nonce: 1,
        requestId: 1,
        lines: 20,
        lineBet: 10n ** 14n,
      },
      nobleKeccak,
    );
    expect(bad.commitmentOk).to.equal(false);
    expect(bad.ok).to.equal(false);
  });
});
