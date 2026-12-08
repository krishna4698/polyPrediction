-- Phase-one testnet deposit accounting. Existing trading balances remain on
-- User until the later trading-integration migration.
CREATE TYPE "DepositStatus" AS ENUM ('CREDITED', 'REORGED');
CREATE TYPE "FaucetRequestStatus" AS ENUM ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED');

ALTER TABLE "User" ADD COLUMN "depositIndex" SERIAL NOT NULL;
CREATE UNIQUE INDEX "User_depositIndex_key" ON "User"("depositIndex");

CREATE TABLE "DepositAddress" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "chainId" INTEGER NOT NULL,
  "address" TEXT NOT NULL,
  "derivationIndex" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DepositAddress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Deposit" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "chainId" INTEGER NOT NULL,
  "txHash" TEXT NOT NULL,
  "logIndex" INTEGER NOT NULL,
  "amountMicro" BIGINT NOT NULL,
  "blockNumber" BIGINT NOT NULL,
  "status" "DepositStatus" NOT NULL DEFAULT 'CREDITED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Deposit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Deposit_amount_positive" CHECK ("amountMicro" > 0)
);

CREATE TABLE "Balance" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "asset" TEXT NOT NULL,
  "availableMicro" BIGINT NOT NULL DEFAULT 0,
  "lockedMicro" BIGINT NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Balance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Balance_available_nonnegative" CHECK ("availableMicro" >= 0),
  CONSTRAINT "Balance_locked_nonnegative" CHECK ("lockedMicro" >= 0)
);

CREATE TABLE "LedgerEntry" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "asset" TEXT NOT NULL,
  "deltaMicro" BIGINT NOT NULL,
  "kind" TEXT NOT NULL,
  "refType" TEXT NOT NULL,
  "refId" TEXT NOT NULL,
  "balanceAfter" BIGINT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ChainCursor" (
  "chainId" INTEGER NOT NULL,
  "lastScannedBlock" BIGINT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ChainCursor_pkey" PRIMARY KEY ("chainId")
);

CREATE TABLE "AllowedToken" (
  "id" TEXT NOT NULL,
  "chainId" INTEGER NOT NULL,
  "address" TEXT NOT NULL,
  "symbol" TEXT NOT NULL,
  "decimals" INTEGER NOT NULL,
  "startBlock" BIGINT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "AllowedToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FaucetRequest" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "amountMicro" BIGINT NOT NULL,
  "txHash" TEXT,
  "status" "FaucetRequestStatus" NOT NULL DEFAULT 'PENDING',
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FaucetRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FaucetRequest_amount_positive" CHECK ("amountMicro" > 0)
);

CREATE UNIQUE INDEX "DepositAddress_chainId_address_key" ON "DepositAddress"("chainId", "address");
CREATE UNIQUE INDEX "DepositAddress_userId_chainId_key" ON "DepositAddress"("userId", "chainId");
CREATE INDEX "DepositAddress_address_idx" ON "DepositAddress"("address");
CREATE UNIQUE INDEX "Deposit_chainId_txHash_logIndex_key" ON "Deposit"("chainId", "txHash", "logIndex");
CREATE INDEX "Deposit_userId_createdAt_idx" ON "Deposit"("userId", "createdAt");
CREATE UNIQUE INDEX "Balance_userId_asset_key" ON "Balance"("userId", "asset");
CREATE UNIQUE INDEX "LedgerEntry_userId_asset_kind_refType_refId_key" ON "LedgerEntry"("userId", "asset", "kind", "refType", "refId");
CREATE INDEX "LedgerEntry_userId_createdAt_idx" ON "LedgerEntry"("userId", "createdAt");
CREATE UNIQUE INDEX "AllowedToken_chainId_address_key" ON "AllowedToken"("chainId", "address");
CREATE INDEX "FaucetRequest_userId_createdAt_idx" ON "FaucetRequest"("userId", "createdAt");

ALTER TABLE "DepositAddress" ADD CONSTRAINT "DepositAddress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Deposit" ADD CONSTRAINT "Deposit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Balance" ADD CONSTRAINT "Balance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FaucetRequest" ADD CONSTRAINT "FaucetRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
