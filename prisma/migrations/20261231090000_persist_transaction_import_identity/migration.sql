-- AlterTable
ALTER TABLE "PortfolioTransaction" ADD COLUMN     "importExternalId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioTransaction_portfolioAccountId_importExternalId_key" ON "PortfolioTransaction"("portfolioAccountId", "importExternalId");
