// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IRandomOracle} from "../interfaces/IRandomOracle.sol";
import {IRandomnessConsumer} from "../interfaces/IRandomnessConsumer.sol";

/// @notice Test stub that records oracle callbacks.
contract MockRandomnessConsumer is IRandomnessConsumer {
    IRandomOracle public immutable oracle;
    bytes32 public lastWord;
    uint256 public lastRequestId;

    error OnlyOracle();

    constructor(IRandomOracle oracle_) {
        oracle = oracle_;
    }

    function request(address player, bytes32 clientSeed, uint64 nonce) external returns (uint256) {
        return oracle.requestRandomness(player, clientSeed, nonce);
    }

    function expire(uint256 requestId) external {
        oracle.expireRequest(requestId);
    }

    function onRandomness(uint256 requestId, bytes32 randomWord) external {
        if (msg.sender != address(oracle)) revert OnlyOracle();
        lastRequestId = requestId;
        lastWord = randomWord;
    }
}
