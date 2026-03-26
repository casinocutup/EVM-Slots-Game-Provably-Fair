import crypto from 'crypto';
import mongoose from 'mongoose';
import { LotteryRound } from '../models/LotteryRound.js';
import { Ticket } from '../models/Ticket.js';
import { config } from '../config.js';
import { randomUintBelow } from '../utils/cryptoRandom.js';
import { getConnection, verifyTreasuryIncomingTransfer, sendPayout } from './solanaService.js';

type RoundDoc = InstanceType<typeof LotteryRound>;
type TicketDoc = InstanceType<typeof Ticket>;

export async function getCurrentOpenRound(): Promise<RoundDoc | null> {
  return LotteryRound.findOne({ status: 'open' }).sort({ roundNumber: -1 });
}

export async function ensureBootstrapRound(): Promise<void> {
  const count = await LotteryRound.countDocuments();
  if (count > 0) return;
  const closesAt = new Date(Date.now() + config.defaultRoundDurationHours * 3600 * 1000);
  await LotteryRound.create({
    roundNumber: 1,
    status: 'open',
    ticketPriceLamports: String(config.defaultTicketPriceLamports),
    maxTickets: config.defaultMaxTickets,
    soldCount: 0,
    closesAt,
    prizePoolLamports: '0',
  });
}

function roundAcceptsTickets(round: RoundDoc): boolean {
  if (round.status !== 'open') return false;
  if (round.soldCount >= round.maxTickets) return false;
  if (new Date() >= new Date(round.closesAt)) return false;
  return true;
}

export type SubmitTicketResult =
  | { ok: true; ticket: TicketDoc; round: RoundDoc }
  | { ok: false; code: string; detail?: string };

export async function submitTicket(params: {
  roundId: string;
  walletAddress: string;
  purchaseTxSignature: string;
}): Promise<SubmitTicketResult> {
  const { roundId, walletAddress, purchaseTxSignature } = params;
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const round = await LotteryRound.findById(roundId).session(session);
    if (!round) {
      await session.abortTransaction();
      return { ok: false, code: 'ROUND_NOT_FOUND' };
    }
    if (!roundAcceptsTickets(round)) {
      await session.abortTransaction();
      return { ok: false, code: 'ROUND_NOT_ACCEPTING' };
    }

    const existingSig = await Ticket.findOne({ purchaseTxSignature }).session(session);
    if (existingSig) {
      await session.abortTransaction();
      return { ok: false, code: 'TX_ALREADY_USED' };
    }

    const price = BigInt(round.ticketPriceLamports);
    const v = await verifyTreasuryIncomingTransfer(
      purchaseTxSignature,
      walletAddress,
      Number(price)
    );
    if (!v.ok) {
      await session.abortTransaction();
      return { ok: false, code: 'PAYMENT_VERIFY_FAILED', detail: v.reason };
    }

    const nextNum = round.soldCount + 1;
    const created = await Ticket.create(
      [
        {
          roundId: round._id,
          walletAddress,
          ticketNumber: nextNum,
          purchaseTxSignature,
        },
      ],
      { session }
    );
    const ticket = created[0]!;

    round.soldCount = nextNum;
    const pool = BigInt(round.prizePoolLamports || '0') + price;
    round.prizePoolLamports = pool.toString();
    await round.save({ session });

    await session.commitTransaction();
    return { ok: true, ticket, round };
  } catch (e) {
    await session.abortTransaction();
    throw e;
  } finally {
    session.endSession();
  }
}

export type RunDrawResult =
  | { ok: true; round: RoundDoc; winningTicket: TicketDoc }
  | { ok: false; code: string };

export async function runDraw(roundId: string): Promise<RunDrawResult> {
  const round = await LotteryRound.findById(roundId);
  if (!round) return { ok: false, code: 'ROUND_NOT_FOUND' };
  if (round.status !== 'open') {
    return { ok: false, code: 'ROUND_NOT_OPEN' };
  }
  if (round.soldCount < 1) {
    return { ok: false, code: 'NO_TICKETS' };
  }
  const now = new Date();
  if (now < new Date(round.closesAt) && round.soldCount < round.maxTickets) {
    return { ok: false, code: 'ROUND_STILL_ACTIVE' };
  }

  round.status = 'drawing';
  const slot = await getConnection().getSlot('confirmed');
  const commitment = crypto
    .createHash('sha256')
    .update(`${String(round._id)}:${slot}:${Date.now()}`)
    .digest('hex');
  round.drawCommitment = commitment;
  await round.save();

  const tickets = await Ticket.find({ roundId: round._id }).sort({ ticketNumber: 1 });
  const idx = randomUintBelow(tickets.length);
  const win = tickets[idx]!;
  round.status = 'closed';
  round.winnerWallet = win.walletAddress;
  round.winningTicketId = win._id;
  round.winningTicketNumber = win.ticketNumber;
  await round.save();

  const nextNum = round.roundNumber + 1;
  const closesAt = new Date(Date.now() + config.defaultRoundDurationHours * 3600 * 1000);
  await LotteryRound.create({
    roundNumber: nextNum,
    status: 'open',
    ticketPriceLamports: round.ticketPriceLamports,
    maxTickets: round.maxTickets,
    soldCount: 0,
    closesAt,
    prizePoolLamports: '0',
  });

  return { ok: true, round, winningTicket: win };
}

export type PayoutRoundResult =
  | { ok: true; signature: string }
  | { ok: false; code: string; detail?: string };

export async function payoutRound(roundId: string): Promise<PayoutRoundResult> {
  const round = await LotteryRound.findById(roundId);
  if (!round) return { ok: false, code: 'ROUND_NOT_FOUND' };
  if (round.status !== 'closed') return { ok: false, code: 'ROUND_NOT_CLOSED' };
  if (!round.winnerWallet) return { ok: false, code: 'NO_WINNER' };
  if (round.payoutTxSignature) return { ok: false, code: 'ALREADY_PAID' };

  const lamports = BigInt(round.prizePoolLamports || '0');
  if (lamports <= 0n) return { ok: false, code: 'ZERO_POOL' };

  const result = await sendPayout(round.winnerWallet, lamports);
  if (!result.ok) {
    round.payoutError = result.error || 'payout_failed';
    await round.save();
    return { ok: false, code: 'PAYOUT_FAILED', detail: result.error };
  }
  round.payoutTxSignature = result.signature;
  round.payoutError = null;
  await round.save();
  return { ok: true, signature: result.signature };
}

export type CreateRoundResult =
  | { ok: true; round: RoundDoc }
  | { ok: false; code: string };

export async function createRound(params: {
  ticketPriceLamports: string;
  maxTickets: number;
  durationHours: number;
}): Promise<CreateRoundResult> {
  const { ticketPriceLamports, maxTickets, durationHours } = params;
  const last = await LotteryRound.findOne().sort({ roundNumber: -1 });
  const next = (last?.roundNumber || 0) + 1;
  const open = await LotteryRound.findOne({ status: 'open' });
  if (open) {
    return { ok: false, code: 'OPEN_ROUND_EXISTS' };
  }
  const closesAt = new Date(Date.now() + Number(durationHours) * 3600 * 1000);
  const r = await LotteryRound.create({
    roundNumber: next,
    status: 'open',
    ticketPriceLamports: String(ticketPriceLamports),
    maxTickets: Number(maxTickets),
    soldCount: 0,
    closesAt,
    prizePoolLamports: '0',
  });
  return { ok: true, round: r };
}
