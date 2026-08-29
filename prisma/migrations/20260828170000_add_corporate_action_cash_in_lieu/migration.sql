-- Store a cash-in-lieu payment on the corporate action that removed the
-- fractional unit. This keeps the cash proceeds linked without decrementing
-- the holding a second time through a separate sale.
ALTER TABLE "PortfolioCorporateAction"
ADD COLUMN "cashInLieuAmount" DECIMAL(20,2);
