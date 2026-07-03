-- CreateEnum
CREATE TYPE "PortfolioTermDepositInterestPaymentFrequency" AS ENUM ('AT_MATURITY', 'ANNUAL', 'MONTHLY', 'OTHER');

-- CreateTable
CREATE TABLE "PortfolioTermDepositContract" (
    "id" TEXT NOT NULL,
    "portfolioAccountId" TEXT NOT NULL,
    "principalAmount" DECIMAL(20,2) NOT NULL,
    "annualGrossRateBps" INTEGER NOT NULL,
    "maturityDate" DATE NOT NULL,
    "interestPaymentFrequency" "PortfolioTermDepositInterestPaymentFrequency" NOT NULL,
    "earlyWithdrawalTerms" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioTermDepositContract_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioTermDepositContract_portfolioAccountId_key" ON "PortfolioTermDepositContract"("portfolioAccountId");

-- CreateIndex
CREATE INDEX "PortfolioTermDepositContract_maturityDate_idx" ON "PortfolioTermDepositContract"("maturityDate");

-- AddForeignKey
ALTER TABLE "PortfolioTermDepositContract" ADD CONSTRAINT "PortfolioTermDepositContract_portfolioAccountId_fkey" FOREIGN KEY ("portfolioAccountId") REFERENCES "PortfolioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
