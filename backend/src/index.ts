import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { connectDb } from './db.js';
import { ensureBootstrapRound } from './services/lotteryService.js';
import authRoutes from './routes/authRoutes.js';
import lotteryRoutes from './routes/lotteryRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

async function main(): Promise<void> {
  await connectDb(config.mongoUri);
  await ensureBootstrapRound();

  const app = express();
  app.use(
    cors({
      origin: config.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/lottery', lotteryRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  });

  app.listen(config.port, () => {
    console.log(`Lottery API listening on http://localhost:${config.port}`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
