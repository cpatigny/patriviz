-- CreateEnum
CREATE TYPE "PortfolioAnalyticsTimelineKind" AS ENUM ('WEALTH', 'INVESTMENT_VALUE');

-- CreateEnum
CREATE TYPE "PortfolioAnalyticsTimelineGranularity" AS ENUM ('DAILY', 'MONTHLY', 'YEARLY', 'ALL_TIME');

-- CreateTable
CREATE TABLE "PortfolioAccountTimelineAggregate" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "portfolioAccountId" TEXT NOT NULL,
    "kind" "PortfolioAnalyticsTimelineKind" NOT NULL,
    "granularity" "PortfolioAnalyticsTimelineGranularity" NOT NULL,
    "periodKey" TEXT NOT NULL,
    "status" "PortfolioAnalyticsAggregateStatus" NOT NULL DEFAULT 'STALE',
    "version" INTEGER NOT NULL,
    "computedAt" TIMESTAMP(3),
    "value" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioAccountTimelineAggregate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortfolioProfileTimelineAggregate" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "kind" "PortfolioAnalyticsTimelineKind" NOT NULL,
    "granularity" "PortfolioAnalyticsTimelineGranularity" NOT NULL,
    "periodKey" TEXT NOT NULL,
    "status" "PortfolioAnalyticsAggregateStatus" NOT NULL DEFAULT 'STALE',
    "version" INTEGER NOT NULL,
    "computedAt" TIMESTAMP(3),
    "value" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioProfileTimelineAggregate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioAccountTimelineAggregate_portfolioAccountId_kind_granularity_periodKey_key" ON "PortfolioAccountTimelineAggregate"("portfolioAccountId", "kind", "granularity", "periodKey");

-- CreateIndex
CREATE INDEX "PortfolioAccountTimelineAggregate_profileId_portfolioAccountId_kind_granularity_status_version_idx" ON "PortfolioAccountTimelineAggregate"("profileId", "portfolioAccountId", "kind", "granularity", "status", "version");

-- CreateIndex
CREATE INDEX "PortfolioAccountTimelineAggregate_profileId_kind_granularity_status_version_idx" ON "PortfolioAccountTimelineAggregate"("profileId", "kind", "granularity", "status", "version");

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioProfileTimelineAggregate_profileId_kind_granularity_periodKey_key" ON "PortfolioProfileTimelineAggregate"("profileId", "kind", "granularity", "periodKey");

-- CreateIndex
CREATE INDEX "PortfolioProfileTimelineAggregate_profileId_kind_granularity_status_version_idx" ON "PortfolioProfileTimelineAggregate"("profileId", "kind", "granularity", "status", "version");

-- AddForeignKey
ALTER TABLE "PortfolioAccountTimelineAggregate" ADD CONSTRAINT "PortfolioAccountTimelineAggregate_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioAccountTimelineAggregate" ADD CONSTRAINT "PortfolioAccountTimelineAggregate_portfolioAccountId_fkey" FOREIGN KEY ("portfolioAccountId") REFERENCES "PortfolioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioProfileTimelineAggregate" ADD CONSTRAINT "PortfolioProfileTimelineAggregate_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
