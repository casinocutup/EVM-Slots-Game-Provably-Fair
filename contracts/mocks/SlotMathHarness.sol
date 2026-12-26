// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {SlotMath} from "../libraries/SlotMath.sol";

/// @notice Test-only wrapper so Hardhat can call the library through the ABI.
contract SlotMathHarness {
    function deriveStops(bytes32 randomWord) external pure returns (uint8[5] memory) {
        return SlotMath.deriveStops(randomWord);
    }

    function buildWindow(uint8[5] memory stops) external pure returns (uint8[3][5] memory) {
        return SlotMath.buildWindow(stops);
    }

    function evaluateLine(uint8[5] memory symbols) external pure returns (uint256) {
        return SlotMath.evaluateLine(symbols);
    }

    function evaluate(
        bytes32 randomWord,
        uint8 lines,
        uint256 lineBet
    )
        external
        pure
        returns (
            uint256 payout,
            uint256 lineWin,
            uint256 scatterWin,
            uint8 scatterCount,
            uint8[5] memory stops
        )
    {
        SlotMath.SpinResult memory result = SlotMath.evaluate(randomWord, lines, lineBet);
        return (result.payout, result.lineWin, result.scatterWin, result.scatterCount, result.stops);
    }

    function maxPayout(uint8 lines, uint256 lineBet) external pure returns (uint256) {
        return SlotMath.maxPayout(lines, lineBet);
    }

    function symbolAt(uint8 reel, uint8 index) external pure returns (uint8) {
        return SlotMath.symbolAt(reel, index);
    }
}
