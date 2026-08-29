-- CreateEnum
CREATE TYPE "PortfolioCorporateActionKind" AS ENUM ('SPLIT', 'REVERSE_SPLIT');
CREATE TYPE "PortfolioCorporateActionQuantitySource" AS ENUM ('REPORTED', 'CALCULATED');
CREATE TYPE "PortfolioCorporateActionSource" AS ENUM ('MANUAL', 'IMPORT');

-- AlterTable
ALTER TABLE "PortfolioTransaction"
  ADD COLUMN "corporateActionId" TEXT,
  ADD COLUMN "intradayOrder" INTEGER NOT NULL DEFAULT 0;

-- Backfill a deterministic technical order. It is not asserted to be broker order.
WITH ordered AS (
  SELECT "id",
         ROW_NUMBER() OVER (
           PARTITION BY "portfolioAccountId", "executedAt"
           ORDER BY "createdAt", "id"
         ) - 1 AS "technicalOrder"
  FROM "PortfolioTransaction"
)
UPDATE "PortfolioTransaction" AS transaction
SET "intradayOrder" = ordered."technicalOrder"
FROM ordered
WHERE transaction."id" = ordered."id";

-- CreateTable
CREATE TABLE "PortfolioCorporateAction" (
  "id" TEXT NOT NULL,
  "portfolioAccountId" TEXT NOT NULL,
  "portfolioPositionId" TEXT NOT NULL,
  "kind" "PortfolioCorporateActionKind" NOT NULL,
  "effectiveAt" DATE NOT NULL,
  "intradayOrder" INTEGER NOT NULL DEFAULT 0,
  "ratioNumerator" INTEGER NOT NULL,
  "ratioDenominator" INTEGER NOT NULL,
  "resultingQuantity" DECIMAL(20,8) NOT NULL,
  "resultingQuantitySource" "PortfolioCorporateActionQuantitySource" NOT NULL,
  "source" "PortfolioCorporateActionSource" NOT NULL DEFAULT 'MANUAL',
  "description" TEXT,
  "externalId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PortfolioCorporateAction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PortfolioCorporateAction_ratio_check" CHECK (
    "ratioNumerator" > 0 AND "ratioDenominator" > 0 AND
    (("kind" = 'SPLIT' AND "ratioNumerator" > "ratioDenominator") OR
     ("kind" = 'REVERSE_SPLIT' AND "ratioNumerator" < "ratioDenominator"))
  ),
  CONSTRAINT "PortfolioCorporateAction_resulting_quantity_check" CHECK ("resultingQuantity" >= 0)
);

CREATE UNIQUE INDEX "PortfolioCorporateAction_portfolioAccountId_source_externalId_key"
  ON "PortfolioCorporateAction"("portfolioAccountId", "source", "externalId");
CREATE INDEX "PortfolioCorporateAction_portfolioAccountId_effectiveAt_intradayOrder_idx"
  ON "PortfolioCorporateAction"("portfolioAccountId", "effectiveAt", "intradayOrder");
CREATE INDEX "PortfolioCorporateAction_portfolioPositionId_effectiveAt_intradayOrder_idx"
  ON "PortfolioCorporateAction"("portfolioPositionId", "effectiveAt", "intradayOrder");
CREATE INDEX "PortfolioTransaction_corporateActionId_idx"
  ON "PortfolioTransaction"("corporateActionId");
CREATE INDEX "PortfolioTransaction_portfolioAccountId_executedAt_intradayOrder_idx"
  ON "PortfolioTransaction"("portfolioAccountId", "executedAt", "intradayOrder");

ALTER TABLE "PortfolioCorporateAction"
  ADD CONSTRAINT "PortfolioCorporateAction_portfolioAccountId_fkey"
  FOREIGN KEY ("portfolioAccountId") REFERENCES "PortfolioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PortfolioCorporateAction"
  ADD CONSTRAINT "PortfolioCorporateAction_portfolioPositionId_fkey"
  FOREIGN KEY ("portfolioPositionId") REFERENCES "PortfolioPosition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PortfolioTransaction"
  ADD CONSTRAINT "PortfolioTransaction_corporateActionId_fkey"
  FOREIGN KEY ("corporateActionId") REFERENCES "PortfolioCorporateAction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
