-- CreateEnum
CREATE TYPE "PortfolioTaxLotKind" AS ENUM ('CASH_CONTRIBUTION', 'CASH_WITHDRAWAL', 'SECURITY_ACQUISITION', 'SECURITY_DISPOSAL', 'CRYPTO_ACQUISITION', 'CRYPTO_DISPOSAL', 'CRYPTO_CONVERSION', 'LIFE_INSURANCE_PRE_2017_PREMIUM', 'LIFE_INSURANCE_POST_2017_PREMIUM', 'LIFE_INSURANCE_PRODUCT', 'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID', 'PER_DEDUCTED_PAYMENT', 'PER_NON_DEDUCTED_PAYMENT', 'PER_EMPLOYER_PAYMENT', 'EMPLOYEE_SAVINGS_PAYMENT', 'EMPLOYEE_SAVINGS_PRODUCT', 'TRANSFER_IN', 'TRANSFER_OUT');

-- CreateEnum
CREATE TYPE "PortfolioTaxLotProductType" AS ENUM ('CASH', 'SECURITY', 'CRYPTO_ASSET', 'EURO_FUND', 'UNIT_LINKED', 'FUND', 'EMPLOYEE_SAVINGS_UNIT', 'RETIREMENT_COMPARTMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "PortfolioTaxLotRegime" AS ENUM ('UNKNOWN', 'EXEMPT', 'PFU', 'CAPITAL_GAINS', 'SOCIAL_CONTRIBUTIONS_ONLY', 'LIFE_INSURANCE_PRE_2017', 'LIFE_INSURANCE_POST_2017', 'DEDUCTED_CONTRIBUTION', 'NON_DEDUCTED_CONTRIBUTION', 'EMPLOYEE_SAVINGS_LOCKED');

-- CreateTable
CREATE TABLE "PortfolioTaxLot" (
    "id" TEXT NOT NULL,
    "portfolioAccountId" TEXT NOT NULL,
    "portfolioPositionId" TEXT,
    "sourceTransactionId" TEXT,
    "kind" "PortfolioTaxLotKind" NOT NULL,
    "productType" "PortfolioTaxLotProductType",
    "taxRegime" "PortfolioTaxLotRegime" NOT NULL DEFAULT 'UNKNOWN',
    "amount" DECIMAL(20,2),
    "taxableProductAmount" DECIMAL(20,2),
    "costBasisAmount" DECIMAL(20,2),
    "socialContributionsPaidAmount" DECIMAL(20,2),
    "quantity" DECIMAL(20,8),
    "unitPrice" DECIMAL(20,8),
    "feeAmount" DECIMAL(20,2),
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "acquiredAt" DATE NOT NULL,
    "availableAt" DATE,
    "disposedAt" DATE,
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioTaxLot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PortfolioTaxLot_portfolioAccountId_acquiredAt_createdAt_idx" ON "PortfolioTaxLot"("portfolioAccountId", "acquiredAt", "createdAt");

-- CreateIndex
CREATE INDEX "PortfolioTaxLot_portfolioPositionId_acquiredAt_idx" ON "PortfolioTaxLot"("portfolioPositionId", "acquiredAt");

-- CreateIndex
CREATE INDEX "PortfolioTaxLot_sourceTransactionId_idx" ON "PortfolioTaxLot"("sourceTransactionId");

-- CreateIndex
CREATE INDEX "PortfolioTaxLot_kind_taxRegime_idx" ON "PortfolioTaxLot"("kind", "taxRegime");

-- AddForeignKey
ALTER TABLE "PortfolioTaxLot" ADD CONSTRAINT "PortfolioTaxLot_portfolioAccountId_fkey" FOREIGN KEY ("portfolioAccountId") REFERENCES "PortfolioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioTaxLot" ADD CONSTRAINT "PortfolioTaxLot_portfolioPositionId_fkey" FOREIGN KEY ("portfolioPositionId") REFERENCES "PortfolioPosition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioTaxLot" ADD CONSTRAINT "PortfolioTaxLot_sourceTransactionId_fkey" FOREIGN KEY ("sourceTransactionId") REFERENCES "PortfolioTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
