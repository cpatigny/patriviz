-- Add optional profile-level marginal income tax rate used by PER estimates.
CREATE TYPE "TaxMarginalIncomeRate" AS ENUM ('RATE_0', 'RATE_11', 'RATE_30', 'RATE_41', 'RATE_45');

ALTER TABLE "Profile" ADD COLUMN "taxMarginalIncomeRate" "TaxMarginalIncomeRate";
