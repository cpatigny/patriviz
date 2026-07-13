-- Add nullable realized gain/loss analytics fields so old aggregate rows cannot
-- be mistaken for computed zero values.
ALTER TABLE "PortfolioAccountAnalyticsAggregate"
  ADD COLUMN "realizedGainLossAmount" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossSalesProceeds" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossCostBasis" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossDirectFees" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossTransactionCount" INTEGER,
  ADD COLUMN "realizedGainLossExcludedCount" INTEGER;

ALTER TABLE "PortfolioProfileAnalyticsAggregate"
  ADD COLUMN "realizedGainLossAmount" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossSalesProceeds" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossCostBasis" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossDirectFees" DECIMAL(20, 2),
  ADD COLUMN "realizedGainLossTransactionCount" INTEGER,
  ADD COLUMN "realizedGainLossExcludedCount" INTEGER;
