CREATE TYPE "PortfolioPositionAssetType" AS ENUM (
  'STOCK',
  'ETF',
  'FUND',
  'BOND',
  'CRYPTO',
  'CASH',
  'OTHER'
);

CREATE TABLE "PortfolioPosition" (
  "id" TEXT NOT NULL,
  "portfolioAccountId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "symbol" TEXT,
  "assetType" "PortfolioPositionAssetType" NOT NULL,
  "quantity" DECIMAL(20,8) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PortfolioPosition_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PortfolioPosition_portfolioAccountId_createdAt_idx"
ON "PortfolioPosition"("portfolioAccountId", "createdAt");

ALTER TABLE "PortfolioPosition"
ADD CONSTRAINT "PortfolioPosition_portfolioAccountId_fkey"
FOREIGN KEY ("portfolioAccountId")
REFERENCES "PortfolioAccount"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
