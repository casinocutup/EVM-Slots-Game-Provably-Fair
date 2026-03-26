import { Router } from 'express';
import { Ticket } from '../models/Ticket.js';
import { LotteryRound } from '../models/LotteryRound.js';
import { getTreasuryPublicKey } from '../services/solanaService.js';
import { getCurrentOpenRound, submitTicket } from '../services/lotteryService.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

router.get('/public-config', (_req, res) => {
  res.json({
    treasuryPublicKey: getTreasuryPublicKey().toBase58(),
  });
});

router.get('/current', async (_req, res) => {
  try {
    const round = await getCurrentOpenRound();
    if (!round) {
      res.json({ round: null });
      return;
    }
    res.json({
      round: {
        id: String(round._id),
        roundNumber: round.roundNumber,
        status: round.status,
        ticketPriceLamports: round.ticketPriceLamports,
        maxTickets: round.maxTickets,
        soldCount: round.soldCount,
        closesAt: round.closesAt,
        prizePoolLamports: round.prizePoolLamports,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.get('/rounds', async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const rounds = await LotteryRound.find()
      .sort({ roundNumber: -1 })
      .limit(limit)
      .select(
        'roundNumber status ticketPriceLamports maxTickets soldCount closesAt winnerWallet winningTicketNumber prizePoolLamports payoutTxSignature createdAt'
      )
      .lean();
    res.json({ rounds });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.get('/rounds/:roundNumber', async (req, res) => {
  try {
    const n = Number(req.params.roundNumber);
    if (!Number.isFinite(n)) {
      res.status(400).json({ error: 'invalid_round' });
      return;
    }
    const round = await LotteryRound.findOne({ roundNumber: n }).lean();
    if (!round) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.json({ round });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.post('/ticket', requireAuth, async (req, res) => {
  try {
    const { roundId, purchaseTxSignature } = (req.body ?? {}) as {
      roundId?: string;
      purchaseTxSignature?: string;
    };
    if (!roundId || !purchaseTxSignature) {
      res.status(400).json({ error: 'roundId_and_purchaseTxSignature_required' });
      return;
    }
    const result = await submitTicket({
      roundId,
      walletAddress: req.walletAddress!,
      purchaseTxSignature,
    });
    if (!result.ok) {
      const status = result.code === 'PAYMENT_VERIFY_FAILED' ? 400 : 409;
      res.status(status).json({ error: result.code, detail: result.detail });
      return;
    }
    res.status(201).json({
      ticket: {
        id: result.ticket._id,
        ticketNumber: result.ticket.ticketNumber,
        roundId: result.ticket.roundId,
        purchaseTxSignature: result.ticket.purchaseTxSignature,
      },
      round: {
        soldCount: result.round.soldCount,
        prizePoolLamports: result.round.prizePoolLamports,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.get('/my-tickets', requireAuth, async (req, res) => {
  try {
    const roundId = req.query.roundId;
    const q: { walletAddress: string; roundId?: string } = {
      walletAddress: req.walletAddress!,
    };
    if (typeof roundId === 'string' && roundId) q.roundId = roundId;
    const tickets = await Ticket.find(q)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('roundId', 'roundNumber status closesAt')
      .lean();
    res.json({ tickets });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

export default router;
