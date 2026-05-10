-- CreateEnum
CREATE TYPE "TaxHouseholdStatus" AS ENUM ('SINGLE', 'COUPLE');

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN "taxHouseholdStatus" "TaxHouseholdStatus";
