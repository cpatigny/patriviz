ALTER TABLE "PortfolioPosition"
  ADD COLUMN "fundProvider" TEXT,
  ADD COLUMN "fundShareClass" TEXT,
  ADD COLUMN "scpiSharePrice" DECIMAL(20,2),
  ADD COLUMN "scpiWithdrawalPrice" DECIMAL(20,2),
  ADD COLUMN "bondIssuer" TEXT,
  ADD COLUMN "bondNominalValue" DECIMAL(20,2),
  ADD COLUMN "bondCouponRate" DECIMAL(7,4),
  ADD COLUMN "bondMaturityDate" DATE,
  ADD COLUMN "cryptoNetwork" TEXT,
  ADD COLUMN "cryptoCustody" TEXT;

ALTER TABLE "PortfolioPosition"
  ADD CONSTRAINT "PortfolioPosition_scpiSharePrice_non_negative"
    CHECK ("scpiSharePrice" IS NULL OR "scpiSharePrice" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioPosition_scpiWithdrawalPrice_non_negative"
    CHECK ("scpiWithdrawalPrice" IS NULL OR "scpiWithdrawalPrice" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioPosition_bondNominalValue_non_negative"
    CHECK ("bondNominalValue" IS NULL OR "bondNominalValue" >= 0) NOT VALID,
  ADD CONSTRAINT "PortfolioPosition_bondCouponRate_non_negative"
    CHECK ("bondCouponRate" IS NULL OR "bondCouponRate" >= 0) NOT VALID;
