import mongoose, { Schema } from 'mongoose';

const nonceSchema = new Schema(
  {
    walletAddress: { type: String, required: true, index: true },
    nonce: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

nonceSchema.index({ walletAddress: 1 }, { unique: true });

export const Nonce = mongoose.model('Nonce', nonceSchema);
