CREATE TYPE "PortfolioTransactionKind" AS ENUM (
  'CASH_DEPOSIT',
  'CASH_WITHDRAWAL',
  'DIVIDEND',
  'FEE'
);

CREATE TABLE "PortfolioTransaction" (
  "id" TEXT NOT NULL,
  "portfolioAccountId" TEXT NOT NULL,
  "kind" "PortfolioTransactionKind" NOT NULL,
  "amount" DECIMAL(20,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "description" TEXT,
  "executedAt" DATE NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PortfolioTransaction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PortfolioTransaction_portfolioAccountId_executedAt_createdAt_idx"
ON "PortfolioTransaction"("portfolioAccountId", "executedAt", "createdAt");

ALTER TABLE "PortfolioTransaction"
ADD CONSTRAINT "PortfolioTransaction_portfolioAccountId_fkey"
FOREIGN KEY ("portfolioAccountId")
REFERENCES "PortfolioAccount"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
