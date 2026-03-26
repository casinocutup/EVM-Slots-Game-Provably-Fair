import dotenv from 'dotenv';

dotenv.config();

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env: ${name}`);
  return v;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  mongoUri: required('MONGODB_URI'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpires: process.env.JWT_EXPIRES || '7d',
  solanaRpcUrl: required('SOLANA_RPC_URL'),
  treasuryPublicKey: required('TREASURY_PUBLIC_KEY'),
  treasurySecretKey: process.env.TREASURY_SECRET_KEY || '',
  adminApiKey: process.env.ADMIN_API_KEY || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  defaultTicketPriceLamports: BigInt(process.env.DEFAULT_TICKET_PRICE_LAMPORTS || '10000000'),
  defaultMaxTickets: Number(process.env.DEFAULT_MAX_TICKETS || 100),
  defaultRoundDurationHours: Number(process.env.DEFAULT_ROUND_DURATION_HOURS || 24),
};
