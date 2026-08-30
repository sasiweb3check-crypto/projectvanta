# VANTA

Lightweight Solana token intelligence + caller desk.

Token is the center. Curated **source wallets** discover tokens. Discovered holders are observed, then promoted only when priority rules justify the cost. Scoring is three families — Source Alpha, Independent Intelligence Confluence, Market / Token Quality — plus survival, momentum, and entry quality. Paper / degen mode only.

This repo follows the locked north-star architecture. It does not add a graph DB, multi-chain, AI agents, full-holder dumps, GMGN as a hard dependency, or live trading.

## What is implemented

1. Prisma schema — canonical `Wallet` + thin `SourceWallet`, `AlphaEvent`, point-in-time `Snapshot` / `Score` / `HolderSnapshot`, Call attribution, paper portfolio.
2. Source wallet CRUD + Helius activity ingestion.
3. Token create from source activity + DexScreener validation + first snapshot.
4. `getTokenLargestAccounts` + owner resolution + enrichment priority (0–3).
5. AlphaEvent recording (idempotent).
6. Independent confluence detector + notifications.
7. Feature engine + append-only Score.
8. Call creation with source / intel / event attribution.
9. Paper trades with slippage, fees, point-in-time marks.
10. Performance / setup attribution views.

Background jobs (Render cron → `POST /api/jobs/:name`):

- `source-poller` · `token-validate` · `top-holders` · `enrich-queue`
- `score-engine` · `confluence` · `snapshot-refresh` · `quality-recalc`

## Access I need from you (cannot deploy without these)

I cannot log into your Aiven or Render accounts from here. Send these and the desk goes live:

1. **Aiven Postgres Service URI** → `DATABASE_URL`  
   Aiven Console → your PostgreSQL service → Overview → **Service URI**.  
   Append `sslmode=require&connection_limit=5&pool_timeout=10`.  
   Allow public access or the Render egress IPs.

2. **Helius API key** → `HELIUS_API_KEY`  
   Primary RPC / DAS / signatures / largest accounts. Without it, jobs skip ingestion.

3. **Render** — connect this GitHub repo. Blueprint is `render.yaml`.  
   Set `DATABASE_URL`, `HELIUS_API_KEY`, `CRON_SECRET`, and `VANTA_URL` (your Render web URL) on the cron jobs.

Optional later: `GMGN_API_KEY` (never required).

## Local

```bash
cp .env.example .env
# paste Aiven URI + Helius key
npm install
npx prisma migrate deploy
npm test
npm run dev
```

## Deploy (Render + Aiven)

1. Create Aiven PostgreSQL (PG 16 is fine). Copy Service URI into `DATABASE_URL`.
2. On Render: New Blueprint → this repo, or New Web Service (`npm ci && npx prisma generate && npx prisma migrate deploy && npm run build` / `npm start`).
3. Health check: `/api/health`.
4. In Render → Cron Jobs, POST to these paths with header `Authorization: Bearer $CRON_SECRET`:
   - every 2 min: `/api/jobs/source-poller`
   - every 3 min: `/api/jobs/token-validate` and `/api/jobs/score-engine`
   - every 4 min: `/api/jobs/confluence`
   - every 5 min: `/api/jobs/top-holders` and `/api/jobs/snapshot-refresh`
   - every 10 min: `/api/jobs/enrich-queue`
   - daily 06:15 UTC: `/api/jobs/quality-recalc`

## Scoring (iterate later)

Weights live in `src/lib/config.ts`. Final score is confidence-weighted so low-confidence intelligence cannot dominate. Quality uses independent historical outcomes + sample confidence + recency decay — never “our paper trade won, boost the wallet.”
