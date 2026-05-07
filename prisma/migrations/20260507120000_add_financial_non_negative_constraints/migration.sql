ALTER TABLE "PortfolioTransaction"
  ADD CONSTRAINT "PortfolioTransaction_amount_non_negative"
    CHECK ("amount" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTransaction_quantity_non_negative"
    CHECK ("quantity" IS NULL OR "quantity" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTransaction_unitPrice_non_negative"
    CHECK ("unitPrice" IS NULL OR "unitPrice" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioTransaction_feeAmount_non_negative"
    CHECK ("feeAmount" IS NULL OR "feeAmount" >= 0) NOT VALID;

ALTER TABLE "PortfolioValuationSnapshot"
  ADD CONSTRAINT "PortfolioValuationSnapshot_value_non_negative"
    CHECK ("value" >= 0) NOT VALID;
