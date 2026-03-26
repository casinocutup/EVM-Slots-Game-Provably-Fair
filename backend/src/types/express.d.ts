declare global {
  namespace Express {
    interface Request {
      walletAddress?: string;
    }
  }
}

export {};
