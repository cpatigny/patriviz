-- AlterTable
ALTER TABLE "PortfolioTransaction"
ADD COLUMN "portfolioPositionId" TEXT;

-- CreateIndex
CREATE INDEX "PortfolioTransaction_portfolioPositionId_executedAt_createdAt_idx"
ON "PortfolioTransaction"("portfolioPositionId", "executedAt", "createdAt");

-- AddForeignKey
ALTER TABLE "PortfolioTransaction"
ADD CONSTRAINT "PortfolioTransaction_portfolioPositionId_fkey"
FOREIGN KEY ("portfolioPositionId") REFERENCES "PortfolioPosition"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
