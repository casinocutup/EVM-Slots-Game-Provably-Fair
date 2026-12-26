# Deployments

Network deployment receipts are written here by `scripts/deploy.ts`.

- `commitment.json` is the public hash-chain tip. It is safe to publish.
- `localhost.json` / `sepolia.json` record contract addresses after deploy.
- Secret preimages live in `secrets/hash-chain.json` and must never be committed.
