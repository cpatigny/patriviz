CREATE INDEX "PortfolioAccount_profileId_isArchived_idx"
ON "PortfolioAccount"("profileId", "isArchived");

CREATE INDEX "PortfolioTransaction_portfolioAccountId_kind_executedAt_idx"
ON "PortfolioTransaction"("portfolioAccountId", "kind", "executedAt");
