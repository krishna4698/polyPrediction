-- AlterTable
ALTER TABLE "Positions" ADD COLUMN     "lockedQty" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lockedBalance" INTEGER NOT NULL DEFAULT 0;
