-- AlterTable
ALTER TABLE "PortfolioPosition" ADD COLUMN "isArchived" BOOLEAN NOT NULL DEFAULT false;

-- DropIndex
DROP INDEX "PortfolioPosition_portfolioAccountId_createdAt_idx";

-- CreateIndex
CREATE INDEX "PortfolioPosition_portfolioAccountId_isArchived_createdAt_idx" ON "PortfolioPosition"("portfolioAccountId", "isArchived", "createdAt");
