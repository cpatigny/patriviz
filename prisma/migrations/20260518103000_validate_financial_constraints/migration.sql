ALTER TABLE "PortfolioTransaction"
  VALIDATE CONSTRAINT "PortfolioTransaction_amount_non_negative",
  VALIDATE CONSTRAINT "PortfolioTransaction_quantity_non_negative",
  VALIDATE CONSTRAINT "PortfolioTransaction_unitPrice_non_negative",
  VALIDATE CONSTRAINT "PortfolioTransaction_feeAmount_non_negative";

ALTER TABLE "PortfolioValuationSnapshot"
  VALIDATE CONSTRAINT "PortfolioValuationSnapshot_value_non_negative";

ALTER TABLE "PortfolioTaxLot"
  VALIDATE CONSTRAINT "PortfolioTaxLot_amount_non_negative",
  VALIDATE CONSTRAINT "PortfolioTaxLot_quantity_non_negative",
  VALIDATE CONSTRAINT "PortfolioTaxLot_unitPrice_non_negative",
  VALIDATE CONSTRAINT "PortfolioTaxLot_feeAmount_non_negative",
  VALIDATE CONSTRAINT "PortfolioTaxLot_taxableProductAmount_non_negative",
  VALIDATE CONSTRAINT "PortfolioTaxLot_socialContributionsPaidAmount_non_negative",
  VALIDATE CONSTRAINT "PortfolioTaxLot_costBasisAmount_non_negative";
