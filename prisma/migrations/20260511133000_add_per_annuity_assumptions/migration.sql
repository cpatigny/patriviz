-- Add structured PER annuity assumptions for future annuity tax estimates.
CREATE TYPE "PortfolioPerAnnuityType" AS ENUM ('LIFE_ANNUITY');

ALTER TABLE "PortfolioAccount"
ADD COLUMN "perAnnuityType" "PortfolioPerAnnuityType",
ADD COLUMN "perAnnuityStartAge" INTEGER;
