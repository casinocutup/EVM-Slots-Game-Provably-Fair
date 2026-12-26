import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("SlotMachine", () => {
  const LINE_BET = 10n ** 14n; // 0.0001 ETH
  const LINES = 20;
  const STAKE = LINE_BET * BigInt(LINES);

  async function deploy() {
    const [owner, player, other] = await ethers.getSigners();
    const oracle = await (await ethers.getContractFactory("MockRandomOracle")).deploy();
    const slots = await (await ethers.getContractFactory("SlotMachine")).deploy(
      owner.address,
      await oracle.getAddress(),
    );
    await slots.depositBankroll({ value: ethers.parseEther("50") });
    return { owner, player, other, oracle, slots };
  }

  it("rejects a zero client seed and mismatched stake", async () => {
    const { slots, player } = await deploy();
    await expect(
      slots.connect(player).placeBet(ethers.ZeroHash, LINES, LINE_BET, { value: STAKE }),
    ).to.be.revertedWithCustomError(slots, "EmptyClientSeed");

    const seed = ethers.hexlify(ethers.randomBytes(32));
    await expect(
      slots.connect(player).placeBet(seed, LINES, LINE_BET, { value: STAKE - 1n }),
    ).to.be.revertedWithCustomError(slots, "InvalidStake");
  });

  it("settles a spin from oracle randomness and lets the player claim", async () => {
    const { slots, player, oracle } = await deploy();
    const seed = ethers.hexlify(ethers.randomBytes(32));
    await slots.connect(player).placeBet(seed, LINES, LINE_BET, { value: STAKE });

    const word = ethers.keccak256(ethers.toUtf8Bytes("forced-win-check"));
    const preview = await slots.preview(word, LINES, LINE_BET);
    await oracle.fulfill(1, word);

    const spin = await slots.spins(1);
    expect(spin.status).to.equal(2); // Settled
    expect(spin.payout).to.equal(preview.payout);

    if (preview.payout > 0n) {
      await expect(slots.connect(player).claim()).to.changeEtherBalance(player, preview.payout);
    } else {
      await expect(slots.connect(player).claim()).to.be.revertedWithCustomError(slots, "NothingToClaim");
    }
  });

  it("blocks a second spin while one is pending", async () => {
    const { slots, player } = await deploy();
    const seed = ethers.hexlify(ethers.randomBytes(32));
    await slots.connect(player).placeBet(seed, LINES, LINE_BET, { value: STAKE });
    await expect(
      slots.connect(player).placeBet(seed, LINES, LINE_BET, { value: STAKE }),
    ).to.be.revertedWithCustomError(slots, "SpinInFlight");
  });

  it("refunds the stake if the oracle misses the reveal timeout", async () => {
    const { slots, player } = await deploy();
    const seed = ethers.hexlify(ethers.randomBytes(32));
    await slots.connect(player).placeBet(seed, LINES, LINE_BET, { value: STAKE });

    await expect(slots.connect(player).refundExpired(1)).to.be.revertedWithCustomError(
      slots,
      "TimeoutNotReached",
    );

    await time.increase(60 * 60 + 1);
    await slots.connect(player).refundExpired(1);
    await expect(slots.connect(player).claim()).to.changeEtherBalance(player, STAKE);
  });

  it("prevents the owner from withdrawing reserved bankroll", async () => {
    const { slots, player, owner } = await deploy();
    const seed = ethers.hexlify(ethers.randomBytes(32));
    await slots.connect(player).placeBet(seed, LINES, LINE_BET, { value: STAKE });
    const available = await slots.availableBankroll();
    await expect(
      slots.connect(owner).withdrawBankroll(owner.address, available + 1n),
    ).to.be.revertedWithCustomError(slots, "InsolventWithdraw");
  });
});
