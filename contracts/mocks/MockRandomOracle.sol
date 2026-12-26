// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IRandomOracle} from "../interfaces/IRandomOracle.sol";
import {IRandomnessConsumer} from "../interfaces/IRandomnessConsumer.sol";

/// @notice Deterministic oracle for unit tests. Not for production.
contract MockRandomOracle is IRandomOracle {
    struct Request {
        address consumer;
        address player;
        bytes32 clientSeed;
        uint64 nonce;
        bool fulfilled;
        bool expired;
    }

    uint256 public override nextRequestId = 1;
    uint256 public override nextFulfillId = 1;
    bytes32 public override commitment = keccak256("mock-commitment");

    mapping(uint256 => Request) public requests;
    mapping(uint256 => bytes32) public forcedWords;

    function requestRandomness(
        address player,
        bytes32 clientSeed,
        uint64 nonce
    ) external returns (uint256 requestId) {
        requestId = nextRequestId++;
        requests[requestId] = Request({
            consumer: msg.sender,
            player: player,
            clientSeed: clientSeed,
            nonce: nonce,
            fulfilled: false,
            expired: false
        });
        emit RandomnessRequested(requestId, msg.sender, player, clientSeed, nonce, uint64(requestId));
    }

    function expireRequest(uint256 requestId) external {
        Request storage req = requests[requestId];
        require(req.consumer == msg.sender, "not consumer");
        require(!req.fulfilled, "fulfilled");
        req.expired = true;
        emit RequestExpired(requestId);
    }

    function setWord(uint256 requestId, bytes32 word) external {
        forcedWords[requestId] = word;
    }

    function fulfill(uint256 requestId, bytes32 word) external {
        Request storage req = requests[requestId];
        require(req.consumer != address(0), "unknown");
        require(!req.fulfilled && !req.expired, "closed");
        req.fulfilled = true;
        nextFulfillId = requestId + 1;
        bytes32 randomWord = word == bytes32(0) ? forcedWords[requestId] : word;
        IRandomnessConsumer(req.consumer).onRandomness(requestId, randomWord);
        emit RandomnessFulfilled(requestId, bytes32(0), randomWord, commitment);
    }
}
