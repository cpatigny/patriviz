ALTER TABLE "PortfolioTransaction"
ADD COLUMN "transactionGroupId" TEXT;

CREATE INDEX "PortfolioTransaction_transactionGroupId_idx"
ON "PortfolioTransaction"("transactionGroupId");
