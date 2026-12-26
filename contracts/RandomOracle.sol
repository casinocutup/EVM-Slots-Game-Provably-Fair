// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IRandomOracle} from "./interfaces/IRandomOracle.sol";
import {IRandomnessConsumer} from "./interfaces/IRandomnessConsumer.sol";

/// @title RandomOracle
/// @notice Hash-chain random oracle for EVM games.
///
/// The operator publishes `commitment = keccak256(preimage_1)` before any bets.
/// Each fulfillment reveals the next preimage, checks it against the commitment,
/// then advances the commitment. Combined with a player client seed, the
/// contract evaluates:
///
///   randomWord = keccak256(abi.encode(DOMAIN, preimage, clientSeed, player, nonce, requestId))
///
/// Keccak-256 is treated as a random oracle: computationally unpredictable
/// before the preimage is revealed, and publicly verifiable afterwards.
/// Requests must be fulfilled in order so the hash chain cannot skip or rewind.
contract RandomOracle is IRandomOracle, Ownable2Step {
    bytes32 public constant DOMAIN = keccak256("EVM_SLOTS_RANDOM_ORACLE_V1");

    struct Request {
        address consumer;
        address player;
        bytes32 clientSeed;
        uint64 nonce;
        uint64 chainIndex;
        bool fulfilled;
        bool expired;
    }

    address public fulfiller;
    bytes32 public override commitment;
    uint64 public chainIndex;
    uint256 public override nextRequestId = 1;
    uint256 public override nextFulfillId = 1;

    mapping(address => bool) public authorizedConsumers;
    mapping(uint256 => Request) public requests;

    error ZeroAddress();
    error ZeroCommitment();
    error NotFulfiller();
    error NotConsumer();
    error UnauthorizedConsumer();
    error UnknownRequest();
    error RequestClosed();
    error OutOfOrder();
    error InvalidPreimage();
    error EmptyClientSeed();

    event FulfillerUpdated(address indexed previous, address indexed current);
    event ConsumerAuthorizationUpdated(address indexed consumer, bool authorized);
    event CommitmentInitialized(bytes32 indexed commitment);

    modifier onlyFulfiller() {
        if (msg.sender != fulfiller) revert NotFulfiller();
        _;
    }

    constructor(
        address initialOwner,
        address initialFulfiller,
        bytes32 initialCommitment
    ) Ownable(initialOwner) {
        if (initialFulfiller == address(0)) revert ZeroAddress();
        if (initialCommitment == bytes32(0)) revert ZeroCommitment();
        fulfiller = initialFulfiller;
        commitment = initialCommitment;
        emit FulfillerUpdated(address(0), initialFulfiller);
        emit CommitmentInitialized(initialCommitment);
    }

    function setFulfiller(address newFulfiller) external onlyOwner {
        if (newFulfiller == address(0)) revert ZeroAddress();
        emit FulfillerUpdated(fulfiller, newFulfiller);
        fulfiller = newFulfiller;
    }

    function setConsumer(address consumer, bool authorized) external onlyOwner {
        if (consumer == address(0)) revert ZeroAddress();
        authorizedConsumers[consumer] = authorized;
        emit ConsumerAuthorizationUpdated(consumer, authorized);
    }

    /// @notice Rotate to a fresh hash chain after the previous chain is exhausted
    ///         or retired. Only allowed when no requests are outstanding.
    function rotateCommitment(bytes32 newCommitment) external onlyOwner {
        if (newCommitment == bytes32(0)) revert ZeroCommitment();
        if (nextFulfillId != nextRequestId) revert RequestClosed();
        commitment = newCommitment;
        chainIndex = 0;
        emit CommitmentInitialized(newCommitment);
    }

    function requestRandomness(
        address player,
        bytes32 clientSeed,
        uint64 nonce
    ) external returns (uint256 requestId) {
        if (!authorizedConsumers[msg.sender]) revert UnauthorizedConsumer();
        if (player == address(0)) revert ZeroAddress();
        if (clientSeed == bytes32(0)) revert EmptyClientSeed();

        requestId = nextRequestId++;
        uint64 assignedIndex = chainIndex + 1;
        chainIndex = assignedIndex;

        requests[requestId] = Request({
            consumer: msg.sender,
            player: player,
            clientSeed: clientSeed,
            nonce: nonce,
            chainIndex: assignedIndex,
            fulfilled: false,
            expired: false
        });

        emit RandomnessRequested(requestId, msg.sender, player, clientSeed, nonce, assignedIndex);
    }

    function expireRequest(uint256 requestId) external {
        Request storage req = requests[requestId];
        if (req.consumer == address(0)) revert UnknownRequest();
        if (req.consumer != msg.sender) revert NotConsumer();
        if (req.fulfilled || req.expired) revert RequestClosed();
        req.expired = true;
        emit RequestExpired(requestId);
    }

    /// @notice Reveal the next hash-chain preimage and settle the oldest open request.
    /// @dev Expired requests still consume a chain step so the published sequence stays intact.
    function fulfill(uint256 requestId, bytes32 preimage) external onlyFulfiller {
        if (requestId != nextFulfillId) revert OutOfOrder();

        Request storage req = requests[requestId];
        if (req.consumer == address(0)) revert UnknownRequest();
        if (req.fulfilled) revert RequestClosed();
        if (keccak256(abi.encodePacked(preimage)) != commitment) revert InvalidPreimage();

        commitment = preimage;
        nextFulfillId = requestId + 1;
        req.fulfilled = true;

        bytes32 randomWord = deriveRandomWord(
            preimage,
            req.clientSeed,
            req.player,
            req.nonce,
            requestId
        );

        if (!req.expired) {
            IRandomnessConsumer(req.consumer).onRandomness(requestId, randomWord);
        }

        emit RandomnessFulfilled(requestId, preimage, randomWord, commitment);
    }

    function deriveRandomWord(
        bytes32 preimage,
        bytes32 clientSeed,
        address player,
        uint64 nonce,
        uint256 requestId
    ) public pure returns (bytes32) {
        return keccak256(abi.encode(DOMAIN, preimage, clientSeed, player, nonce, requestId));
    }

    function getRequest(uint256 requestId) external view returns (Request memory) {
        return requests[requestId];
    }
}
