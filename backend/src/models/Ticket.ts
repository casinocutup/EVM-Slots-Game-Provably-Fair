import mongoose, { Schema } from 'mongoose';

const ticketSchema = new Schema(
  {
    roundId: { type: Schema.Types.ObjectId, ref: 'LotteryRound', required: true, index: true },
    walletAddress: { type: String, required: true, index: true },
    ticketNumber: { type: Number, required: true },
    purchaseTxSignature: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

ticketSchema.index({ roundId: 1, walletAddress: 1 });

export const Ticket = mongoose.model('Ticket', ticketSchema);
