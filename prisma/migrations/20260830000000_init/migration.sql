-- North-star initial schema. Canonical Wallet + thin SourceWallet. Point-in-time everything.

CREATE TYPE "WalletStage" AS ENUM ('UNKNOWN', 'OBSERVED', 'RELEVANT', 'ENRICHED', 'INTELLIGENCE', 'SMART', 'PROFITABLE');
CREATE TYPE "TokenLifecycle" AS ENUM ('NEW', 'VALIDATING', 'ACTIVE', 'WATCH', 'CALLED', 'DEAD', 'REJECTED');
CREATE TYPE "AlphaEventType" AS ENUM ('SOURCE_BUY', 'SOURCE_SELL', 'INTELLIGENCE_BUY', 'INTELLIGENCE_SELL', 'HOLDER_APPEAR', 'SIZEABLE_ADD');
CREATE TYPE "CallStatus" AS ENUM ('CANDIDATE', 'WATCH', 'OPEN', 'CLOSED', 'EXPIRED', 'SKIPPED');
CREATE TYPE "NotificationType" AS ENUM ('SOURCE_ALERT', 'INTELLIGENCE_CONFLUENCE', 'CALL_CREATED', 'QUALITY_UPDATE');
CREATE TYPE "PaperMode" AS ENUM ('PAPER', 'DEGEN');
CREATE TYPE "PaperTradeStatus" AS ENUM ('OPEN', 'CLOSED');

CREATE TABLE "Wallet" (
    "id" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "stage" "WalletStage" NOT NULL DEFAULT 'UNKNOWN',
    "enrichmentPriority" INTEGER NOT NULL DEFAULT 0,
    "qualityScore" DOUBLE PRECISION,
    "confidence" DOUBLE PRECISION,
    "sampleSize" INTEGER NOT NULL DEFAULT 0,
    "labels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "firstSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUpdated" TIMESTAMP(3) NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Wallet_address_key" ON "Wallet"("address");
CREATE INDEX "Wallet_stage_idx" ON "Wallet"("stage");
CREATE INDEX "Wallet_enrichmentPriority_stage_idx" ON "Wallet"("enrichmentPriority", "stage");
CREATE INDEX "Wallet_qualityScore_idx" ON "Wallet"("qualityScore");
CREATE INDEX "Wallet_lastSeen_idx" ON "Wallet"("lastSeen");

CREATE TABLE "SourceWallet" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "notes" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SourceWallet_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SourceWallet_walletId_key" ON "SourceWallet"("walletId");
CREATE INDEX "SourceWallet_isActive_idx" ON "SourceWallet"("isActive");

CREATE TABLE "Token" (
    "id" TEXT NOT NULL,
    "mint" TEXT NOT NULL,
    "symbol" TEXT,
    "name" TEXT,
    "createdAt" TIMESTAMP(3),
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lifecycleStage" "TokenLifecycle" NOT NULL DEFAULT 'NEW',
    "discoveredByWalletId" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    CONSTRAINT "Token_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Token_mint_key" ON "Token"("mint");
CREATE INDEX "Token_lifecycleStage_idx" ON "Token"("lifecycleStage");
CREATE INDEX "Token_firstSeenAt_idx" ON "Token"("firstSeenAt");

CREATE TABLE "HolderSnapshot" (
    "id" TEXT NOT NULL,
    "tokenId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "balance" TEXT NOT NULL,
    "pct" DOUBLE PRECISION,
    "rank" INTEGER,
    "snapshotAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HolderSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HolderSnapshot_tokenId_snapshotAt_idx" ON "HolderSnapshot"("tokenId", "snapshotAt");
CREATE INDEX "HolderSnapshot_walletId_snapshotAt_idx" ON "HolderSnapshot"("walletId", "snapshotAt");

CREATE TABLE "Snapshot" (
    "id" TEXT NOT NULL,
    "tokenId" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "price" DOUBLE PRECISION,
    "marketCap" DOUBLE PRECISION,
    "volume5m" DOUBLE PRECISION,
    "volume1h" DOUBLE PRECISION,
    "volume24h" DOUBLE PRECISION,
    "liquidity" DOUBLE PRECISION,
    "holdersCount" INTEGER,
    "buyPressure" DOUBLE PRECISION,
    "safetyFlags" JSONB NOT NULL DEFAULT '{}',
    "source" TEXT NOT NULL DEFAULT 'dexscreener',
    CONSTRAINT "Snapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Snapshot_tokenId_timestamp_idx" ON "Snapshot"("tokenId", "timestamp");

CREATE TABLE "AlphaEvent" (
    "id" TEXT NOT NULL,
    "tokenId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "eventType" "AlphaEventType" NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "isSource" BOOLEAN NOT NULL,
    "qualityAtTime" DOUBLE PRECISION,
    "size" DOUBLE PRECISION,
    "valueUsd" DOUBLE PRECISION,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "externalId" TEXT,
    CONSTRAINT "AlphaEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AlphaEvent_externalId_key" ON "AlphaEvent"("externalId");
CREATE UNIQUE INDEX "AlphaEvent_tokenId_walletId_eventType_timestamp_key" ON "AlphaEvent"("tokenId", "walletId", "eventType", "timestamp");
CREATE INDEX "AlphaEvent_tokenId_timestamp_idx" ON "AlphaEvent"("tokenId", "timestamp");
CREATE INDEX "AlphaEvent_walletId_timestamp_idx" ON "AlphaEvent"("walletId", "timestamp");
CREATE INDEX "AlphaEvent_eventType_timestamp_idx" ON "AlphaEvent"("eventType", "timestamp");
CREATE INDEX "AlphaEvent_isSource_timestamp_idx" ON "AlphaEvent"("isSource", "timestamp");

CREATE TABLE "Score" (
    "id" TEXT NOT NULL,
    "tokenId" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalScore" DOUBLE PRECISION NOT NULL,
    "sourceAlpha" DOUBLE PRECISION NOT NULL,
    "intelligenceConfluence" DOUBLE PRECISION NOT NULL,
    "rawConfluence" DOUBLE PRECISION NOT NULL,
    "independentConfluence" DOUBLE PRECISION NOT NULL,
    "marketQuality" DOUBLE PRECISION NOT NULL,
    "survival" DOUBLE PRECISION NOT NULL,
    "momentum" DOUBLE PRECISION NOT NULL,
    "entryQuality" DOUBLE PRECISION NOT NULL,
    "sourceAlphaConfidence" DOUBLE PRECISION NOT NULL,
    "confluenceConfidence" DOUBLE PRECISION NOT NULL,
    "marketConfidence" DOUBLE PRECISION NOT NULL,
    "breakdown" JSONB NOT NULL,
    CONSTRAINT "Score_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Score_tokenId_timestamp_idx" ON "Score"("tokenId", "timestamp");
CREATE INDEX "Score_finalScore_timestamp_idx" ON "Score"("finalScore", "timestamp");

CREATE TABLE "Call" (
    "id" TEXT NOT NULL,
    "tokenId" TEXT NOT NULL,
    "calledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entryPrice" DOUBLE PRECISION,
    "entryMc" DOUBLE PRECISION,
    "score" DOUBLE PRECISION NOT NULL,
    "breakdown" JSONB NOT NULL,
    "sourceWalletIds" TEXT[],
    "intelligenceWalletIds" TEXT[],
    "alphaEventIds" TEXT[],
    "status" "CallStatus" NOT NULL DEFAULT 'CANDIDATE',
    "outcome" JSONB,
    CONSTRAINT "Call_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Call_tokenId_calledAt_idx" ON "Call"("tokenId", "calledAt");
CREATE INDEX "Call_status_calledAt_idx" ON "Call"("status", "calledAt");

CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "tokenId" TEXT,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),
    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");
CREATE INDEX "Notification_type_createdAt_idx" ON "Notification"("type", "createdAt");

CREATE TABLE "PaperPortfolio" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'default',
    "mode" "PaperMode" NOT NULL DEFAULT 'PAPER',
    "startingUsd" DOUBLE PRECISION NOT NULL DEFAULT 10000,
    "cashUsd" DOUBLE PRECISION NOT NULL DEFAULT 10000,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaperPortfolio_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaperPortfolio_name_key" ON "PaperPortfolio"("name");

CREATE TABLE "PaperTrade" (
    "id" TEXT NOT NULL,
    "portfolioId" TEXT NOT NULL,
    "tokenId" TEXT NOT NULL,
    "callId" TEXT,
    "walletId" TEXT,
    "status" "PaperTradeStatus" NOT NULL DEFAULT 'OPEN',
    "mode" "PaperMode" NOT NULL DEFAULT 'PAPER',
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "entryPrice" DOUBLE PRECISION NOT NULL,
    "exitPrice" DOUBLE PRECISION,
    "sizeUsd" DOUBLE PRECISION NOT NULL,
    "tokensReceived" DOUBLE PRECISION NOT NULL,
    "slippageBps" INTEGER NOT NULL,
    "feeBps" INTEGER NOT NULL,
    "marks" JSONB NOT NULL DEFAULT '[]',
    "realizedPnlUsd" DOUBLE PRECISION,
    "maxMultiple" DOUBLE PRECISION,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    CONSTRAINT "PaperTrade_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PaperTrade_portfolioId_status_idx" ON "PaperTrade"("portfolioId", "status");
CREATE INDEX "PaperTrade_tokenId_openedAt_idx" ON "PaperTrade"("tokenId", "openedAt");

ALTER TABLE "SourceWallet" ADD CONSTRAINT "SourceWallet_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HolderSnapshot" ADD CONSTRAINT "HolderSnapshot_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "Token"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HolderSnapshot" ADD CONSTRAINT "HolderSnapshot_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Snapshot" ADD CONSTRAINT "Snapshot_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "Token"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AlphaEvent" ADD CONSTRAINT "AlphaEvent_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "Token"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AlphaEvent" ADD CONSTRAINT "AlphaEvent_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Score" ADD CONSTRAINT "Score_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "Token"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Call" ADD CONSTRAINT "Call_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "Token"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "Token"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PaperTrade" ADD CONSTRAINT "PaperTrade_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "PaperPortfolio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaperTrade" ADD CONSTRAINT "PaperTrade_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "Token"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaperTrade" ADD CONSTRAINT "PaperTrade_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PaperTrade" ADD CONSTRAINT "PaperTrade_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE SET NULL ON UPDATE CASCADE;
