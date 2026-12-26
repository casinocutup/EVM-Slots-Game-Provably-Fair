// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SlotMath
/// @notice Pure 5x3, 20-line slot evaluation. Reel strips are length 32 so
///         `uint256(hash) & 31` is an unbiased stop index.
/// @dev Keep this library byte-for-byte aligned with `src/game/slotMath.ts`.
library SlotMath {
    uint8 internal constant REELS = 5;
    uint8 internal constant ROWS = 3;
    uint8 internal constant LINES = 20;
    uint8 internal constant STRIP_LEN = 32;

    uint8 internal constant CHERRY = 0;
    uint8 internal constant LEMON = 1;
    uint8 internal constant ORANGE = 2;
    uint8 internal constant PLUM = 3;
    uint8 internal constant BELL = 4;
    uint8 internal constant BAR = 5;
    uint8 internal constant SEVEN = 6;
    uint8 internal constant WILD = 7;
    uint8 internal constant SCATTER = 8;

    /// @dev Packed strips: one byte per stop, index 0 is the first stop.
    bytes32 internal constant REEL_0 =
        0x0607080504030201030402010501020003040100000201050304000201000000;
    bytes32 internal constant REEL_1 =
        0x0607080504030302020401010503020100040103000201050004030201000000;
    bytes32 internal constant REEL_2 =
        0x0607080504030302020401010503020106040003010200050004030201000000;
    bytes32 internal constant REEL_3 =
        0x0607080504030302020401010301020006040503010201000004030201000000;
    bytes32 internal constant REEL_4 =
        0x0607080504030201030402010501020003040100000201050304000201000000;

    error InvalidReel();
    error InvalidLineCount();

    function reelStrip(uint8 reel) internal pure returns (bytes32) {
        if (reel == 0) return REEL_0;
        if (reel == 1) return REEL_1;
        if (reel == 2) return REEL_2;
        if (reel == 3) return REEL_3;
        if (reel == 4) return REEL_4;
        revert InvalidReel();
    }

    function symbolAt(uint8 reel, uint8 index) internal pure returns (uint8) {
        return uint8(reelStrip(reel)[index]);
    }

    /// @notice Expand a random-oracle word into five unbiased reel stops.
    function deriveStops(bytes32 randomWord) internal pure returns (uint8[5] memory stops) {
        for (uint8 i = 0; i < REELS; ++i) {
            uint256 hashed = uint256(keccak256(abi.encode(randomWord, i)));
            stops[i] = uint8(hashed & 31);
        }
    }

    /// @notice Visible window. `stops[r]` is the middle row of reel `r`.
    function buildWindow(uint8[5] memory stops) internal pure returns (uint8[3][5] memory window) {
        for (uint8 reel = 0; reel < REELS; ++reel) {
            uint8 stop = stops[reel];
            window[reel][0] = symbolAt(reel, uint8((stop + 31) & 31));
            window[reel][1] = symbolAt(reel, stop);
            window[reel][2] = symbolAt(reel, uint8((stop + 1) & 31));
        }
    }

    function paylineRow(uint8 line, uint8 reel) internal pure returns (uint8) {
        // 20 standard video-slot lines. Values are row indices: 0 top, 1 mid, 2 bot.
        if (line == 0) return 1;
        if (line == 1) return 0;
        if (line == 2) return 2;
        if (line == 3) return reel == 0 || reel == 4 ? 0 : reel == 2 ? 2 : 1;
        if (line == 4) return reel == 0 || reel == 4 ? 2 : reel == 2 ? 0 : 1;
        if (line == 5) return reel < 2 ? 0 : reel == 2 ? 1 : 2;
        if (line == 6) return reel < 2 ? 2 : reel == 2 ? 1 : 0;
        if (line == 7) return reel == 0 || reel == 4 ? 1 : 0;
        if (line == 8) return reel == 0 || reel == 4 ? 1 : 2;
        if (line == 9) return reel == 0 || reel == 4 ? 0 : 1;
        if (line == 10) return reel == 0 || reel == 4 ? 2 : 1;
        if (line == 11) return reel & 1 == 0 ? 1 : 0;
        if (line == 12) return reel & 1 == 0 ? 1 : 2;
        if (line == 13) return reel & 1 == 0 ? 0 : 1;
        if (line == 14) return reel & 1 == 0 ? 2 : 1;
        if (line == 15) return reel == 2 ? 0 : 1;
        if (line == 16) return reel == 2 ? 2 : 1;
        if (line == 17) return reel == 2 ? 1 : 0;
        if (line == 18) return reel == 2 ? 1 : 2;
        if (line == 19) return reel & 1 == 0 ? 0 : 2;
        revert InvalidLineCount();
    }

    /// @dev Multiplier of the line bet for `count` matching symbols.
    function linePay(uint8 symbol, uint8 count) internal pure returns (uint256) {
        if (count < 2 || count > 5) return 0;
        if (symbol == CHERRY) {
            if (count == 2) return 2;
            if (count == 3) return 9;
            if (count == 4) return 24;
            return 55;
        }
        if (count < 3) return 0;
        if (symbol == LEMON) {
            if (count == 3) return 12;
            if (count == 4) return 28;
            return 75;
        }
        if (symbol == ORANGE) {
            if (count == 3) return 15;
            if (count == 4) return 36;
            return 95;
        }
        if (symbol == PLUM) {
            if (count == 3) return 19;
            if (count == 4) return 46;
            return 120;
        }
        if (symbol == BELL) {
            if (count == 3) return 25;
            if (count == 4) return 70;
            return 190;
        }
        if (symbol == BAR) {
            if (count == 3) return 38;
            if (count == 4) return 110;
            return 380;
        }
        if (symbol == SEVEN) {
            if (count == 3) return 55;
            if (count == 4) return 230;
            return 900;
        }
        if (symbol == WILD) {
            if (count == 3) return 90;
            if (count == 4) return 380;
            return 1800;
        }
        return 0;
    }

    function scatterPay(uint8 scatterCount) internal pure returns (uint256) {
        if (scatterCount == 3) return 2;
        if (scatterCount == 4) return 10;
        if (scatterCount >= 5) return 50;
        return 0;
    }

    /// @notice Left-to-right line evaluation. Wild substitutes for every symbol except scatter.
    function evaluateLine(uint8[5] memory symbols) internal pure returns (uint256 multiplier) {
        uint8 wildRun;
        while (wildRun < 5 && symbols[wildRun] == WILD) {
            unchecked {
                ++wildRun;
            }
        }

        uint8 base = 255;
        uint8 count;
        for (uint8 i = 0; i < 5; ++i) {
            uint8 s = symbols[i];
            if (s == SCATTER) break;
            if (s == WILD) {
                unchecked {
                    ++count;
                }
                continue;
            }
            if (base == 255) {
                base = s;
                unchecked {
                    ++count;
                }
                continue;
            }
            if (s == base) {
                unchecked {
                    ++count;
                }
                continue;
            }
            break;
        }

        uint256 wildPay = wildRun >= 3 ? linePay(WILD, wildRun) : 0;
        uint256 subPay;
        if (base != 255 && count >= 2) {
            subPay = linePay(base, count);
        } else if (base == 255 && wildRun >= 3) {
            subPay = linePay(WILD, wildRun);
        }
        return wildPay > subPay ? wildPay : subPay;
    }

    struct SpinResult {
        uint256 payout;
        uint256 lineWin;
        uint256 scatterWin;
        uint8 scatterCount;
        uint8[5] stops;
        uint8[3][5] window;
        uint256[20] lineMultipliers;
    }

    function evaluate(
        bytes32 randomWord,
        uint8 lines,
        uint256 lineBet
    ) internal pure returns (SpinResult memory result) {
        if (lines == 0 || lines > LINES) revert InvalidLineCount();

        result.stops = deriveStops(randomWord);
        result.window = buildWindow(result.stops);

        for (uint8 line = 0; line < lines; ++line) {
            uint8[5] memory symbols;
            for (uint8 reel = 0; reel < REELS; ++reel) {
                symbols[reel] = result.window[reel][paylineRow(line, reel)];
            }
            uint256 mult = evaluateLine(symbols);
            result.lineMultipliers[line] = mult;
            result.lineWin += mult * lineBet;
        }

        for (uint8 reel = 0; reel < REELS; ++reel) {
            for (uint8 row = 0; row < ROWS; ++row) {
                if (result.window[reel][row] == SCATTER) {
                    unchecked {
                        ++result.scatterCount;
                    }
                }
            }
        }

        uint256 totalBet = lineBet * lines;
        result.scatterWin = scatterPay(result.scatterCount) * totalBet;
        result.payout = result.lineWin + result.scatterWin;
    }

    /// @notice Conservative max payout: 20 lines of five wilds. Scatter cannot
    ///         coexist with a full wild window on these strips.
    function maxPayout(uint8 lines, uint256 lineBet) internal pure returns (uint256) {
        if (lines == 0 || lines > LINES) revert InvalidLineCount();
        return linePay(WILD, 5) * lines * lineBet;
    }
}
