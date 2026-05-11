CREATE TYPE "PortfolioTaxExitMode" AS ENUM ('CAPITAL', 'ANNUITY', 'STANDARD_UNLOCKING', 'EARLY_RELEASE');

CREATE TYPE "PortfolioPerContributionDeductibility" AS ENUM ('DEDUCTED', 'NOT_DEDUCTED', 'MIXED_OR_UNKNOWN');

ALTER TABLE "PortfolioAccount"
ADD COLUMN "taxExitMode" "PortfolioTaxExitMode",
ADD COLUMN "perContributionDeductibility" "PortfolioPerContributionDeductibility";
