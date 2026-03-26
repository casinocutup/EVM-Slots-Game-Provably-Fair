import mongoose, { Schema } from 'mongoose';

const lotteryRoundSchema = new Schema(
  {
    roundNumber: { type: Number, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['open', 'drawing', 'closed'],
      default: 'open',
      index: true,
    },
    ticketPriceLamports: { type: String, required: true },
    maxTickets: { type: Number, required: true },
    soldCount: { type: Number, default: 0 },
    closesAt: { type: Date, required: true, index: true },
    winnerWallet: { type: String, default: null },
    winningTicketId: { type: Schema.Types.ObjectId, ref: 'Ticket', default: null },
    winningTicketNumber: { type: Number, default: null },
    prizePoolLamports: { type: String, default: '0' },
    drawCommitment: { type: String, default: null },
    payoutTxSignature: { type: String, default: null },
    payoutError: { type: String, default: null },
  },
  { timestamps: true }
);

export const LotteryRound = mongoose.model('LotteryRound', lotteryRoundSchema);
