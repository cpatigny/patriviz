-- Persist account and profile analytics summaries so portfolio pages can move
-- recurring calculations away from full-history reads.
CREATE TYPE "PortfolioAnalyticsAggregateStatus" AS ENUM ('FRESH', 'STALE', 'FAILED');

CREATE TABLE "PortfolioAccountAnalyticsAggregate" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "portfolioAccountId" TEXT NOT NULL,
    "status" "PortfolioAnalyticsAggregateStatus" NOT NULL DEFAULT 'STALE',
    "version" INTEGER NOT NULL,
    "computedAt" TIMESTAMP(3),
    "staleReason" TEXT,
    "lastError" TEXT,
    "cashBalance" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "latestTotalValue" DECIMAL(20,2),
    "latestPositionValue" DECIMAL(20,2),
    "latestValuedAt" TIMESTAMP(3),
    "netCashContributions" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "incomeTotal" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "feesTotal" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "unrealizedGainLossAmount" DECIMAL(20,2),
    "unrealizedGainLossRate" DECIMAL(20,8),
    "taxTrackingSummary" JSONB,
    "unrealizedGainTaxTrackingSummary" JSONB,
    "annualPerformance" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioAccountAnalyticsAggregate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PortfolioProfileAnalyticsAggregate" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "status" "PortfolioAnalyticsAggregateStatus" NOT NULL DEFAULT 'STALE',
    "version" INTEGER NOT NULL,
    "computedAt" TIMESTAMP(3),
    "staleReason" TEXT,
    "lastError" TEXT,
    "cashBalance" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "latestTotalValue" DECIMAL(20,2),
    "latestPositionValue" DECIMAL(20,2),
    "latestValuedAt" TIMESTAMP(3),
    "netCashContributions" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "incomeTotal" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "feesTotal" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "unrealizedGainLossAmount" DECIMAL(20,2),
    "unrealizedGainLossRate" DECIMAL(20,8),
    "taxTrackingSummary" JSONB,
    "unrealizedGainTaxTrackingSummary" JSONB,
    "annualPerformance" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioProfileAnalyticsAggregate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PortfolioAccountAnalyticsAggregate_portfolioAccountId_key" ON "PortfolioAccountAnalyticsAggregate"("portfolioAccountId");
CREATE UNIQUE INDEX "PortfolioAccountAnalyticsAggregate_profileId_portfolioAccountId_key" ON "PortfolioAccountAnalyticsAggregate"("profileId", "portfolioAccountId");
CREATE INDEX "PortfolioAccountAnalyticsAggregate_profileId_status_version_idx" ON "PortfolioAccountAnalyticsAggregate"("profileId", "status", "version");
CREATE INDEX "PortfolioAccountAnalyticsAggregate_profileId_computedAt_idx" ON "PortfolioAccountAnalyticsAggregate"("profileId", "computedAt");

CREATE UNIQUE INDEX "PortfolioProfileAnalyticsAggregate_profileId_key" ON "PortfolioProfileAnalyticsAggregate"("profileId");
CREATE INDEX "PortfolioProfileAnalyticsAggregate_profileId_status_version_idx" ON "PortfolioProfileAnalyticsAggregate"("profileId", "status", "version");
CREATE INDEX "PortfolioProfileAnalyticsAggregate_profileId_computedAt_idx" ON "PortfolioProfileAnalyticsAggregate"("profileId", "computedAt");

ALTER TABLE "PortfolioAccountAnalyticsAggregate"
ADD CONSTRAINT "PortfolioAccountAnalyticsAggregate_profileId_fkey"
FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PortfolioAccountAnalyticsAggregate"
ADD CONSTRAINT "PortfolioAccountAnalyticsAggregate_portfolioAccountId_fkey"
FOREIGN KEY ("portfolioAccountId") REFERENCES "PortfolioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PortfolioProfileAnalyticsAggregate"
ADD CONSTRAINT "PortfolioProfileAnalyticsAggregate_profileId_fkey"
FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
