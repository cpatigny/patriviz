-- AlterEnum
ALTER TYPE "PortfolioTransactionKind" ADD VALUE 'POSITION_OPENING';

-- DropForeignKey
ALTER TABLE "PortfolioTransaction" DROP CONSTRAINT "PortfolioTransaction_portfolioPositionId_fkey";

-- AlterTable
ALTER TABLE "PortfolioPosition" DROP COLUMN "quantity";

-- AddForeignKey
ALTER TABLE "PortfolioTransaction" ADD CONSTRAINT "PortfolioTransaction_portfolioPositionId_fkey" FOREIGN KEY ("portfolioPositionId") REFERENCES "PortfolioPosition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "PortfolioTransaction_portfolioPositionId_executedAt_createdAt_i" RENAME TO "PortfolioTransaction_portfolioPositionId_executedAt_created_idx";
