-- Add bounded materialized asset allocation payloads to portfolio analytics aggregates.
ALTER TABLE "PortfolioAccountAnalyticsAggregate"
ADD COLUMN "assetAllocation" JSONB;

ALTER TABLE "PortfolioProfileAnalyticsAggregate"
ADD COLUMN "assetAllocation" JSONB;
