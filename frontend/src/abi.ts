export const SLOT_MACHINE_ABI = [
  "function placeBet(bytes32 clientSeed, uint8 lines, uint256 lineBet) payable returns (uint256)",
  "function claim()",
  "function refundExpired(uint256 spinId)",
  "function credits(address) view returns (uint256)",
  "function playerNonce(address) view returns (uint64)",
  "function pendingSpinId(address) view returns (uint256)",
  "function houseBankroll() view returns (uint256)",
  "function availableBankroll() view returns (uint256)",
  "function spins(uint256) view returns (address player, uint96 lineBet, uint8 lines, uint64 nonce, bytes32 clientSeed, uint64 placedAt, uint8 status, bytes32 randomWord, uint256 payout, uint256 reserved, uint8 stop0, uint8 stop1, uint8 stop2, uint8 stop3, uint8 stop4, uint256 requestId)",
  "function getStops(uint256 spinId) view returns (uint8[5])",
  "event SpinPlaced(uint256 indexed spinId, uint256 indexed requestId, address indexed player, uint256 lineBet, uint8 lines, uint64 nonce, bytes32 clientSeed, uint256 stake, uint256 reserved)",
  "event SpinSettled(uint256 indexed spinId, address indexed player, bytes32 randomWord, uint8[5] stops, uint256 payout, uint8 scatterCount)",
] as const;

export const RANDOM_ORACLE_ABI = [
  "function commitment() view returns (bytes32)",
  "function nextFulfillId() view returns (uint256)",
  "function getRequest(uint256 requestId) view returns (address consumer, address player, bytes32 clientSeed, uint64 nonce, uint64 chainIndex, bool fulfilled, bool expired)",
  "event RandomnessFulfilled(uint256 indexed requestId, bytes32 indexed preimage, bytes32 randomWord, bytes32 nextCommitment)",
] as const;
