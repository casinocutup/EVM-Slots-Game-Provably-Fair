import { Router } from 'express';
import { LotteryRound } from '../models/LotteryRound.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { config } from '../config.js';
import {
  runDraw,
  payoutRound,
  createRound,
  ensureBootstrapRound,
} from '../services/lotteryService.js';

const router = Router();

router.use(requireAdmin);

router.post('/bootstrap', async (_req, res) => {
  try {
    await ensureBootstrapRound();
    const open = await LotteryRound.findOne({ status: 'open' }).sort({ roundNumber: -1 });
    res.json({ ok: true, round: open });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.post('/rounds', async (req, res) => {
  try {
    const { ticketPriceLamports, maxTickets, durationHours } = (req.body ?? {}) as {
      ticketPriceLamports?: string | number;
      maxTickets?: number;
      durationHours?: number;
    };
    if (
      ticketPriceLamports === undefined ||
      maxTickets === undefined ||
      durationHours === undefined
    ) {
      res.status(400).json({
        error: 'ticketPriceLamports_maxTickets_durationHours_required',
      });
      return;
    }
    const r = await createRound({
      ticketPriceLamports: String(ticketPriceLamports),
      maxTickets,
      durationHours,
    });
    if (!r.ok) {
      res.status(409).json({ error: r.code });
      return;
    }
    res.status(201).json({ round: r.round });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.post('/draw/:roundId', async (req, res) => {
  try {
    const result = await runDraw(req.params.roundId);
    if (!result.ok) {
      res.status(400).json({ error: result.code });
      return;
    }
    res.json({
      round: result.round,
      winner: {
        wallet: result.winningTicket.walletAddress,
        ticketNumber: result.winningTicket.ticketNumber,
        ticketId: result.winningTicket._id,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.post('/payout/:roundId', async (req, res) => {
  try {
    const result = await payoutRound(req.params.roundId);
    if (!result.ok) {
      res.status(400).json({ error: result.code, detail: result.detail });
      return;
    }
    res.json({ signature: result.signature });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server_error' });
  }
});

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    treasuryPayoutEnabled: Boolean(config.treasurySecretKey),
  });
});

export default router;
