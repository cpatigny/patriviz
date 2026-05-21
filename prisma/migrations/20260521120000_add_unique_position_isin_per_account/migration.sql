-- Prevent two position shells in the same account from sharing one ISIN.
-- PostgreSQL unique indexes allow multiple NULL values, so positions without
-- an ISIN remain supported.
CREATE UNIQUE INDEX "PortfolioPosition_portfolioAccountId_isin_key"
  ON "PortfolioPosition"("portfolioAccountId", "isin");
