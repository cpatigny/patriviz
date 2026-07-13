/**
 * @fileoverview Shared contracts for calculated portfolio analytics aggregate
 * payloads before persistence.
 */

import type { PortfolioMaterializedAnnualPerformance } from './portfolio-annual-performance';
import type { PortfolioAssetAllocation } from './portfolio-asset-allocation';
import type {
  PortfolioTaxEstimateSummary,
  PortfolioUnrealizedGainTaxEstimateSummary,
} from './tax/estimates/portfolio-tax-estimates';

export type PortfolioAnalyticsAggregateCalculation = {
  annualPerformance: PortfolioMaterializedAnnualPerformance | null;
  assetAllocation: PortfolioAssetAllocation | null;
  cashBalance: string;
  feesTotal: string;
  incomeTotal: string;
  latestCashBalance: string | null;
  latestPositionValue: string | null;
  latestTotalValue: string | null;
  latestValuedAt: Date | null;
  netCashContributions: string;
  realizedGainLossAmount: string | null;
  realizedGainLossCostBasis: string | null;
  realizedGainLossDirectFees: string | null;
  realizedGainLossExcludedCount: number | null;
  realizedGainLossSalesProceeds: string | null;
  realizedGainLossTransactionCount: number | null;
  taxTrackingSummary: PortfolioTaxEstimateSummary | null;
  unrealizedGainLossAmount: string | null;
  unrealizedGainLossRate: string | null;
  unrealizedGainTaxTrackingSummary: PortfolioUnrealizedGainTaxEstimateSummary | null;
};

export type PortfolioAccountAnalyticsAggregateCalculation =
  PortfolioAnalyticsAggregateCalculation & {
    portfolioAccountId: string;
  };
