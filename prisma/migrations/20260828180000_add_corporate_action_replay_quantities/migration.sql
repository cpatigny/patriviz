-- Preserve the exact replay context used by corporate-action diagnostics and
-- future edits. Existing rows remain nullable and are populated on mutation.
ALTER TABLE "PortfolioCorporateAction"
ADD COLUMN "quantityBefore" DECIMAL(20,8),
ADD COLUMN "theoreticalQuantity" DECIMAL(20,8);
