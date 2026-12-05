/*
  Warnings:

  - You are about to drop the column `outcome` on the `Order` table. All the data in the column will be lost.
  - Added the required column `outcomeId` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `outcomeId` to the `Positions` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Order" DROP COLUMN "outcome",
ADD COLUMN     "outcomeId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Positions" ADD COLUMN     "outcomeId" TEXT NOT NULL;

-- DropEnum
DROP TYPE "Outcome";

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_outcomeId_fkey" FOREIGN KEY ("outcomeId") REFERENCES "Outcomes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Positions" ADD CONSTRAINT "Positions_outcomeId_fkey" FOREIGN KEY ("outcomeId") REFERENCES "Outcomes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
