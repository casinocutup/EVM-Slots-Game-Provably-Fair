// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IRandomOracle
/// @notice Commit-reveal hash-chain oracle. Keccak-256 is treated as a random oracle.
interface IRandomOracle {
    event RandomnessRequested(
        uint256 indexed requestId,
        address indexed consumer,
        address indexed player,
        bytes32 clientSeed,
        uint64 nonce,
        uint64 chainIndex
    );

    event RandomnessFulfilled(
        uint256 indexed requestId,
        bytes32 indexed preimage,
        bytes32 randomWord,
        bytes32 nextCommitment
    );

    event RequestExpired(uint256 indexed requestId);

    function requestRandomness(
        address player,
        bytes32 clientSeed,
        uint64 nonce
    ) external returns (uint256 requestId);

    function expireRequest(uint256 requestId) external;

    function commitment() external view returns (bytes32);

    function nextRequestId() external view returns (uint256);

    function nextFulfillId() external view returns (uint256);
}
