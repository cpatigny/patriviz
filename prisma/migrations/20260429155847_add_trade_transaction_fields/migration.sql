-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PortfolioTransactionKind" ADD VALUE 'BUY';
ALTER TYPE "PortfolioTransactionKind" ADD VALUE 'SELL';

-- AlterTable
ALTER TABLE "PortfolioTransaction" ADD COLUMN     "assetIsin" TEXT,
ADD COLUMN     "assetLabel" TEXT,
ADD COLUMN     "assetSymbol" TEXT,
ADD COLUMN     "assetType" "PortfolioPositionAssetType",
ADD COLUMN     "feeAmount" DECIMAL(20,2),
ADD COLUMN     "quantity" DECIMAL(20,8),
ADD COLUMN     "unitPrice" DECIMAL(20,8);

-- RenameIndex
ALTER INDEX "PortfolioTransaction_portfolioAccountId_executedAt_createdAt_id" RENAME TO "PortfolioTransaction_portfolioAccountId_executedAt_createdA_idx";
