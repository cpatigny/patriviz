ALTER TABLE "PortfolioTaxLot"
  ADD CONSTRAINT "PortfolioTaxLot_amount_non_negative"
    CHECK ("amount" IS NULL OR "amount" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTaxLot_quantity_non_negative"
    CHECK ("quantity" IS NULL OR "quantity" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTaxLot_unitPrice_non_negative"
    CHECK ("unitPrice" IS NULL OR "unitPrice" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTaxLot_feeAmount_non_negative"
    CHECK ("feeAmount" IS NULL OR "feeAmount" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTaxLot_taxableProductAmount_non_negative"
    CHECK ("taxableProductAmount" IS NULL OR "taxableProductAmount" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTaxLot_socialContributionsPaidAmount_non_negative"
    CHECK ("socialContributionsPaidAmount" IS NULL OR "socialContributionsPaidAmount" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTaxLot_costBasisAmount_non_negative"
    CHECK ("costBasisAmount" IS NULL OR "costBasisAmount" >= 0) NOT VALID;

CREATE INDEX "PortfolioTaxImportBatch_profileId_status_idx"
  ON "PortfolioTaxImportBatch"("profileId", "status");

CREATE INDEX "PortfolioTaxImportRow_batchId_status_rowIndex_idx"
  ON "PortfolioTaxImportRow"("batchId", "status", "rowIndex");
