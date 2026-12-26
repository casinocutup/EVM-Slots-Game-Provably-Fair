import { expect } from "chai";
import { ethers } from "hardhat";
import { keccak256 as nobleKeccak } from "../src/crypto/keccak";
import { REEL_STRIPS, SYMBOL } from "../src/game/constants";
import { evaluateLine, evaluateSpin, deriveStops } from "../src/game/slotMath";

describe("SlotMath", () => {
  async function harness() {
    const factory = await ethers.getContractFactory("SlotMathHarness");
    return factory.deploy();
  }

  it("packs the same reel strips as the TypeScript tables", async () => {
    const math = await harness();
    for (let reel = 0; reel < 5; reel++) {
      for (let i = 0; i < 32; i++) {
        expect(await math.symbolAt(reel, i)).to.equal(REEL_STRIPS[reel][i]);
      }
    }
  });

  it("derives the same stops on-chain and off-chain", async () => {
    const math = await harness();
    const word = ethers.keccak256(ethers.toUtf8Bytes("slot-math-stops"));
    const onchain = await math.deriveStops(word);
    const offchain = deriveStops(ethers.getBytes(word), nobleKeccak);
    expect(onchain.map(Number)).to.deep.equal(offchain);
  });

  it("pays cherry two-of-a-kind and wild substitution", async () => {
    const math = await harness();
    expect(await math.evaluateLine([0, 0, 1, 2, 3])).to.equal(2n);
    expect(await math.evaluateLine([7, 7, 6, 6, 6])).to.equal(900n);
    expect(await math.evaluateLine([7, 7, 7, 7, 7])).to.equal(1800n);
    expect(await math.evaluateLine([7, 7, 7, 8, 6])).to.equal(90n);
    expect(evaluateLine([0, 0, 1, 2, 3])).to.equal(2);
    expect(evaluateLine([7, 7, 6, 6, 6])).to.equal(900);
  });

  it("matches full spin evaluation between Solidity and TypeScript", async () => {
    const math = await harness();
    const word = ethers.keccak256(ethers.toUtf8Bytes("full-spin"));
    const lineBet = 10n ** 14n;
    const [payout, lineWin, scatterWin, scatterCount, stops] = await math.evaluate(word, 20, lineBet);
    const ts = evaluateSpin(ethers.getBytes(word), 20, lineBet, nobleKeccak);
    expect(payout).to.equal(ts.payout);
    expect(lineWin).to.equal(ts.lineWin);
    expect(scatterWin).to.equal(ts.scatterWin);
    expect(Number(scatterCount)).to.equal(ts.scatterCount);
    expect(stops.map(Number)).to.deep.equal(ts.stops);
  });

  it("caps max payout at twenty five-wild lines", async () => {
    const math = await harness();
    const lineBet = 10n ** 14n;
    expect(await math.maxPayout(20, lineBet)).to.equal(1800n * 20n * lineBet);
  });

  it("does not treat scatter as a wild substitute", async () => {
    expect(evaluateLine([SYMBOL.SCATTER, SYMBOL.CHERRY, SYMBOL.CHERRY, SYMBOL.CHERRY, SYMBOL.CHERRY])).to.equal(
      0,
    );
  });
});
