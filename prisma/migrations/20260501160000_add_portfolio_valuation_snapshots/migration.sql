CREATE TYPE "PortfolioValuationSource" AS ENUM (
  'MANUAL'
);

CREATE TABLE "PortfolioValuationSnapshot" (
  "id" TEXT NOT NULL,
  "portfolioPositionId" TEXT NOT NULL,
  "source" "PortfolioValuationSource" NOT NULL DEFAULT 'MANUAL',
  "value" DECIMAL(20, 2) NOT NULL,
  "valuedAt" DATE NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PortfolioValuationSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PortfolioValuationSnapshot_portfolioPositionId_valuedAt_cre_idx"
ON "PortfolioValuationSnapshot"("portfolioPositionId", "valuedAt", "createdAt");

ALTER TABLE "PortfolioValuationSnapshot"
ADD CONSTRAINT "PortfolioValuationSnapshot_portfolioPositionId_fkey"
FOREIGN KEY ("portfolioPositionId") REFERENCES "PortfolioPosition"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
