// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IRandomOracle} from "./interfaces/IRandomOracle.sol";
import {IRandomnessConsumer} from "./interfaces/IRandomnessConsumer.sol";
import {SlotMath} from "./libraries/SlotMath.sol";

/// @title SlotMachine
/// @notice Provably fair 5x3 video slot settled by a keccak-256 random oracle.
///
/// Flow:
///  1. Player submits a non-zero client seed, line count, and exact ETH stake.
///  2. Contract reserves the maximum payout from house bankroll and requests randomness.
///  3. Oracle reveals the next hash-chain preimage; this contract derives stops and pays.
///  4. Winnings are credited, then withdrawn with `claim()`.
///  5. If the oracle stalls past `REVEAL_TIMEOUT`, the player refunds the stake.
contract SlotMachine is IRandomnessConsumer, Ownable2Step, Pausable, ReentrancyGuard {
    uint256 public constant REVEAL_TIMEOUT = 1 hours;
    uint256 public constant MIN_LINE_BET = 0.0001 ether;
    uint256 public constant MAX_LINE_BET = 0.01 ether;
    uint8 public constant MIN_LINES = 1;
    uint8 public constant MAX_LINES = 20;

    enum SpinStatus {
        None,
        Pending,
        Settled,
        Refunded
    }

    struct Spin {
        address player;
        uint96 lineBet;
        uint8 lines;
        uint64 nonce;
        bytes32 clientSeed;
        uint64 placedAt;
        SpinStatus status;
        bytes32 randomWord;
        uint256 payout;
        uint256 reserved;
        uint8 stop0;
        uint8 stop1;
        uint8 stop2;
        uint8 stop3;
        uint8 stop4;
        uint256 requestId;
    }

    IRandomOracle public immutable oracle;

    uint256 public houseBankroll;
    uint256 public reservedBankroll;
    uint256 public totalPlayerCredits;
    uint256 public nextSpinId = 1;

    mapping(uint256 => Spin) public spins;
    mapping(uint256 => uint256) public requestToSpin;
    mapping(address => uint64) public playerNonce;
    mapping(address => uint256) public credits;
    mapping(address => uint256) public pendingSpinId;

    error ZeroAddress();
    error InvalidOracle();
    error InvalidLines();
    error InvalidLineBet();
    error InvalidStake();
    error EmptyClientSeed();
    error SpinInFlight();
    error InsufficientBankroll();
    error UnknownSpin();
    error NotPlayer();
    error SpinNotPending();
    error TimeoutNotReached();
    error NothingToClaim();
    error TransferFailed();
    error InsolventWithdraw();
    error OnlyOracle();
    error UnknownRequest();

    event BankrollDeposited(address indexed from, uint256 amount, uint256 houseBankroll);
    event BankrollWithdrawn(address indexed to, uint256 amount, uint256 houseBankroll);
    event SpinPlaced(
        uint256 indexed spinId,
        uint256 indexed requestId,
        address indexed player,
        uint256 lineBet,
        uint8 lines,
        uint64 nonce,
        bytes32 clientSeed,
        uint256 stake,
        uint256 reserved
    );
    event SpinSettled(
        uint256 indexed spinId,
        address indexed player,
        bytes32 randomWord,
        uint8[5] stops,
        uint256 payout,
        uint8 scatterCount
    );
    event SpinRefunded(uint256 indexed spinId, address indexed player, uint256 stake);
    event Claimed(address indexed player, uint256 amount);

    modifier onlyOracle() {
        if (msg.sender != address(oracle)) revert OnlyOracle();
        _;
    }

    constructor(address initialOwner, IRandomOracle oracle_) Ownable(initialOwner) {
        if (address(oracle_) == address(0)) revert InvalidOracle();
        oracle = oracle_;
    }

    receive() external payable {
        _creditBankroll(msg.sender, msg.value);
    }

    function depositBankroll() external payable {
        _creditBankroll(msg.sender, msg.value);
    }

    function withdrawBankroll(address payable to, uint256 amount) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        uint256 available = availableBankroll();
        if (amount > available) revert InsolventWithdraw();
        houseBankroll -= amount;
        (bool ok, ) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit BankrollWithdrawn(to, amount, houseBankroll);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Place a spin. `msg.value` must equal `lineBet * lines`.
    function placeBet(
        bytes32 clientSeed,
        uint8 lines,
        uint256 lineBet
    ) external payable nonReentrant whenNotPaused returns (uint256 spinId) {
        if (clientSeed == bytes32(0)) revert EmptyClientSeed();
        if (lines < MIN_LINES || lines > MAX_LINES) revert InvalidLines();
        if (lineBet < MIN_LINE_BET || lineBet > MAX_LINE_BET) revert InvalidLineBet();

        uint256 stake = lineBet * lines;
        if (msg.value != stake) revert InvalidStake();
        if (pendingSpinId[msg.sender] != 0) revert SpinInFlight();

        uint256 reserved = SlotMath.maxPayout(lines, lineBet);
        if (availableBankroll() < reserved) revert InsufficientBankroll();

        uint64 nonce = playerNonce[msg.sender] + 1;
        playerNonce[msg.sender] = nonce;

        houseBankroll += stake;
        reservedBankroll += reserved;

        uint256 requestId = oracle.requestRandomness(msg.sender, clientSeed, nonce);
        spinId = nextSpinId++;

        spins[spinId] = Spin({
            player: msg.sender,
            lineBet: uint96(lineBet),
            lines: lines,
            nonce: nonce,
            clientSeed: clientSeed,
            placedAt: uint64(block.timestamp),
            status: SpinStatus.Pending,
            randomWord: bytes32(0),
            payout: 0,
            reserved: reserved,
            stop0: 0,
            stop1: 0,
            stop2: 0,
            stop3: 0,
            stop4: 0,
            requestId: requestId
        });
        requestToSpin[requestId] = spinId;
        pendingSpinId[msg.sender] = spinId;

        emit SpinPlaced(
            spinId,
            requestId,
            msg.sender,
            lineBet,
            lines,
            nonce,
            clientSeed,
            stake,
            reserved
        );
    }

    function onRandomness(uint256 requestId, bytes32 randomWord) external onlyOracle nonReentrant {
        uint256 spinId = requestToSpin[requestId];
        if (spinId == 0) revert UnknownRequest();

        Spin storage spin = spins[spinId];
        if (spin.status != SpinStatus.Pending) revert SpinNotPending();

        SlotMath.SpinResult memory result = SlotMath.evaluate(randomWord, spin.lines, spin.lineBet);

        spin.status = SpinStatus.Settled;
        spin.randomWord = randomWord;
        spin.payout = result.payout;
        spin.stop0 = result.stops[0];
        spin.stop1 = result.stops[1];
        spin.stop2 = result.stops[2];
        spin.stop3 = result.stops[3];
        spin.stop4 = result.stops[4];

        reservedBankroll -= spin.reserved;
        pendingSpinId[spin.player] = 0;

        if (result.payout > 0) {
            if (result.payout > houseBankroll) revert InsufficientBankroll();
            houseBankroll -= result.payout;
            credits[spin.player] += result.payout;
            totalPlayerCredits += result.payout;
        }

        emit SpinSettled(
            spinId,
            spin.player,
            randomWord,
            result.stops,
            result.payout,
            result.scatterCount
        );
    }

    /// @notice Refund a stalled spin after the reveal timeout. Stake returns to credits.
    function refundExpired(uint256 spinId) external nonReentrant {
        Spin storage spin = spins[spinId];
        if (spin.player == address(0)) revert UnknownSpin();
        if (spin.player != msg.sender) revert NotPlayer();
        if (spin.status != SpinStatus.Pending) revert SpinNotPending();
        if (block.timestamp < uint256(spin.placedAt) + REVEAL_TIMEOUT) revert TimeoutNotReached();

        uint256 stake = uint256(spin.lineBet) * spin.lines;
        spin.status = SpinStatus.Refunded;
        reservedBankroll -= spin.reserved;
        pendingSpinId[spin.player] = 0;

        // Stake already sits in houseBankroll; move it to player credits.
        houseBankroll -= stake;
        credits[spin.player] += stake;
        totalPlayerCredits += stake;

        oracle.expireRequest(spin.requestId);

        emit SpinRefunded(spinId, spin.player, stake);
    }

    function claim() external nonReentrant {
        uint256 amount = credits[msg.sender];
        if (amount == 0) revert NothingToClaim();
        credits[msg.sender] = 0;
        totalPlayerCredits -= amount;
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit Claimed(msg.sender, amount);
    }

    function availableBankroll() public view returns (uint256) {
        uint256 locked = reservedBankroll + totalPlayerCredits;
        if (locked >= houseBankroll) return 0;
        return houseBankroll - locked;
    }

    function getStops(uint256 spinId) external view returns (uint8[5] memory stops) {
        Spin storage spin = spins[spinId];
        stops[0] = spin.stop0;
        stops[1] = spin.stop1;
        stops[2] = spin.stop2;
        stops[3] = spin.stop3;
        stops[4] = spin.stop4;
    }

    function preview(bytes32 randomWord, uint8 lines, uint256 lineBet)
        external
        pure
        returns (SlotMath.SpinResult memory)
    {
        return SlotMath.evaluate(randomWord, lines, lineBet);
    }

    function _creditBankroll(address from, uint256 amount) internal {
        if (amount == 0) revert InvalidStake();
        houseBankroll += amount;
        emit BankrollDeposited(from, amount, houseBankroll);
    }
}
