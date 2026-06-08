/**
 * @fileoverview Shared contracts for calculated portfolio analytics aggregate
 * payloads before persistence.
 */

import type {
  PortfolioTaxEstimateSummary,
  PortfolioUnrealizedGainTaxEstimateSummary,
} from './tax/estimates/portfolio-tax-estimates';

export type PortfolioAnalyticsAggregateCalculation = {
  annualPerformance: null;
  cashBalance: string;
  feesTotal: string;
  incomeTotal: string;
  latestPositionValue: string | null;
  latestTotalValue: string | null;
  latestValuedAt: Date | null;
  netCashContributions: string;
  taxTrackingSummary: PortfolioTaxEstimateSummary | null;
  unrealizedGainLossAmount: string | null;
  unrealizedGainLossRate: string | null;
  unrealizedGainTaxTrackingSummary: PortfolioUnrealizedGainTaxEstimateSummary | null;
};

export type PortfolioAccountAnalyticsAggregateCalculation =
  PortfolioAnalyticsAggregateCalculation & {
    portfolioAccountId: string;
  };
