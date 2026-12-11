-- CreateEnum
CREATE TYPE "BtcSide" AS ENUM ('UP', 'DOWN');

-- CreateEnum
CREATE TYPE "BtcRoundStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateEnum
CREATE TYPE "BtcPickStatus" AS ENUM ('PENDING', 'WON', 'LOST');

-- CreateTable
CREATE TABLE "BtcRound" (
    "id" TEXT NOT NULL,
    "roundStart" INTEGER NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "startPriceCents" INTEGER NOT NULL,
    "endPriceCents" INTEGER,
    "status" "BtcRoundStatus" NOT NULL DEFAULT 'OPEN',
    "winningSide" "BtcSide",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BtcRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BtcPick" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "side" "BtcSide" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "payoutCents" INTEGER NOT NULL DEFAULT 0,
    "status" "BtcPickStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BtcPick_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BtcRound_roundStart_key" ON "BtcRound"("roundStart");

-- CreateIndex
CREATE INDEX "BtcRound_status_endTime_idx" ON "BtcRound"("status", "endTime");

-- CreateIndex
CREATE INDEX "BtcPick_roundId_idx" ON "BtcPick"("roundId");

-- CreateIndex
CREATE INDEX "BtcPick_userId_createdAt_idx" ON "BtcPick"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "BtcPick" ADD CONSTRAINT "BtcPick_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "BtcRound"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BtcPick" ADD CONSTRAINT "BtcPick_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
