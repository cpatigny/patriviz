-- Collapse historical duplicates before enforcing the daily valuation key.
-- When duplicates exist, keep the most recently updated row for that position
-- and valuation date.
WITH ranked_snapshots AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "portfolioPositionId", "valuedAt"
      ORDER BY "updatedAt" DESC, "createdAt" DESC, "id" DESC
    ) AS duplicate_rank
  FROM "PortfolioValuationSnapshot"
)
DELETE FROM "PortfolioValuationSnapshot"
WHERE "id" IN (
  SELECT "id"
  FROM ranked_snapshots
  WHERE duplicate_rank > 1
);

DROP INDEX IF EXISTS "PortfolioValuationSnapshot_portfolioPositionId_valuedAt_cre_idx";

CREATE UNIQUE INDEX "PortfolioValuationSnapshot_portfolioPositionId_valuedAt_key"
ON "PortfolioValuationSnapshot"("portfolioPositionId", "valuedAt");
