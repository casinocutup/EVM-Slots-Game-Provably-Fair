// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IRandomnessConsumer
/// @notice Callback surface for games that settle on oracle randomness.
interface IRandomnessConsumer {
    /// @param requestId Identifier assigned by the oracle at request time.
    /// @param randomWord Keccak-256 random-oracle output bound to this request.
    function onRandomness(uint256 requestId, bytes32 randomWord) external;
}
