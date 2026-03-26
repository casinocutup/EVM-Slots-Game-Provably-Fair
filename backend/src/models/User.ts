import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema(
  {
    walletAddress: { type: String, required: true, unique: true, index: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
