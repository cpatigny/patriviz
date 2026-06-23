-- Store cash at the latest valuation date separately from current cash.
ALTER TABLE "PortfolioAccountAnalyticsAggregate"
ADD COLUMN "latestCashBalance" DECIMAL(20,2);

ALTER TABLE "PortfolioProfileAnalyticsAggregate"
ADD COLUMN "latestCashBalance" DECIMAL(20,2);
