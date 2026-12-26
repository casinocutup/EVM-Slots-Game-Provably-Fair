import { expect } from "chai";
import { ethers } from "hardhat";
import { keccak256 as nobleKeccak } from "../src/crypto/keccak";
import { buildHashChain, deriveRandomWord } from "../src/oracle/randomOracle";

describe("RandomOracle", () => {
  async function deploy() {
    const [owner, fulfiller, consumer, player, stranger] = await ethers.getSigners();
    const terminal = ethers.hexlify(ethers.randomBytes(32));
    const chain = buildHashChain(terminal, 8, nobleKeccak);

    const mockFactory = await ethers.getContractFactory("MockRandomnessConsumer");
    // Consumer is a lightweight stub deployed below if present; otherwise use SlotMachine later.
    const oracleFactory = await ethers.getContractFactory("RandomOracle");
    const oracle = await oracleFactory.deploy(owner.address, fulfiller.address, chain.hashes[0]);

    return { owner, fulfiller, consumer, player, stranger, oracle, chain };
  }

  it("rejects fulfillments that do not open the commitment", async () => {
    const { oracle, fulfiller, owner, player, chain } = await deploy();
    const stub = await (await ethers.getContractFactory("MockRandomnessConsumer")).deploy(await oracle.getAddress());
    await oracle.connect(owner).setConsumer(await stub.getAddress(), true);

    const clientSeed = ethers.hexlify(ethers.randomBytes(32));
    await stub.request(player.address, clientSeed, 1);

    await expect(oracle.connect(fulfiller).fulfill(1, chain.hashes[3])).to.be.revertedWithCustomError(
      oracle,
      "InvalidPreimage",
    );
  });

  it("advances the hash chain and matches the TypeScript random word", async () => {
    const { oracle, fulfiller, owner, player, chain } = await deploy();
    const stub = await (await ethers.getContractFactory("MockRandomnessConsumer")).deploy(await oracle.getAddress());
    await oracle.connect(owner).setConsumer(await stub.getAddress(), true);

    const clientSeed = ethers.hexlify(ethers.randomBytes(32));
    await stub.request(player.address, clientSeed, 7);
    await oracle.connect(fulfiller).fulfill(1, chain.hashes[1]);

    expect(await oracle.commitment()).to.equal(chain.hashes[1]);
    const expected = deriveRandomWord(
      {
        preimage: chain.hashes[1],
        clientSeed,
        player: player.address,
        nonce: 7,
        requestId: 1,
      },
      nobleKeccak,
    );
    expect(await stub.lastWord()).to.equal(expected);
  });

  it("requires in-order fulfillment", async () => {
    const { oracle, fulfiller, owner, player, chain } = await deploy();
    const stub = await (await ethers.getContractFactory("MockRandomnessConsumer")).deploy(await oracle.getAddress());
    await oracle.connect(owner).setConsumer(await stub.getAddress(), true);

    const seedA = ethers.hexlify(ethers.randomBytes(32));
    const seedB = ethers.hexlify(ethers.randomBytes(32));
    await stub.request(player.address, seedA, 1);
    await stub.request(player.address, seedB, 2);

    await expect(oracle.connect(fulfiller).fulfill(2, chain.hashes[1])).to.be.revertedWithCustomError(
      oracle,
      "OutOfOrder",
    );
  });

  it("skips the consumer callback for expired requests but still advances the chain", async () => {
    const { oracle, fulfiller, owner, player, chain } = await deploy();
    const stub = await (await ethers.getContractFactory("MockRandomnessConsumer")).deploy(await oracle.getAddress());
    await oracle.connect(owner).setConsumer(await stub.getAddress(), true);

    const clientSeed = ethers.hexlify(ethers.randomBytes(32));
    await stub.request(player.address, clientSeed, 1);
    await stub.expire(1);
    await oracle.connect(fulfiller).fulfill(1, chain.hashes[1]);

    expect(await stub.lastWord()).to.equal(ethers.ZeroHash);
    expect(await oracle.commitment()).to.equal(chain.hashes[1]);
  });
});
