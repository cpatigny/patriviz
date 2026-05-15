ALTER TABLE "PortfolioTaxLot"
  ADD COLUMN "sourceImportRowId" TEXT;

CREATE UNIQUE INDEX "PortfolioTaxLot_sourceImportRowId_key"
  ON "PortfolioTaxLot"("sourceImportRowId");

ALTER TABLE "PortfolioTaxLot"
  ADD CONSTRAINT "PortfolioTaxLot_sourceImportRowId_fkey"
  FOREIGN KEY ("sourceImportRowId")
  REFERENCES "PortfolioTaxImportRow"("id")
  ON DELETE SET NULL
  ON UPDATE CASCADE;
