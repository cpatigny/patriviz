/**
 * @fileoverview Server-side account valuation timeline and annual performance
 * summary builder for the account detail route.
 */

import {
  serializeAnnualPerformanceSectionRows,
  type AnnualPerformanceSectionRow,
} from '@/components/portfolio/annual-performance-section-model';
import {
  calculatePortfolioAnnualPerformance,
  getPortfolioAccountAnnualPerformanceFlowKind,
  selectPortfolioAnnualPerformanceInput,
} from '@/lib/portfolio/portfolio-annual-performance';
import { downsamplePortfolioChartTimeline } from '@/lib/portfolio/portfolio-chart-timelines';
import {
  calculatePortfolioInvestmentValueTimeline,
  type PortfolioInvestmentValueTimelinePoint,
} from '@/lib/portfolio/portfolio-performance';
import { calculatePortfolioAccountCashBalance } from '@/lib/portfolio/portfolio-ledger';
import {
  calculatePortfolioAccountValuationTimeline,
  createPortfolioCurrentAccountValuationPoint,
} from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountKind,
  PortfolioCorporateActionSummary,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

export type AccountDetailPerformanceData = {
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
};

type BuildAccountDetailPerformanceDataInput = {
  accountKind: PortfolioAccountKind;
  corporateActions?: readonly PortfolioCorporateActionSummary[];
  positions: readonly PortfolioPositionSummary[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

/**
 * Builds the account-level performance payload consumed by summary cards,
 * annual performance, and position allocation charts.
 *
 * @param input Account kind plus ledger, position, and valuation source rows.
 * @returns Account valuation timeline, latest valuation, and annual rows.
 */
export function buildAccountDetailPerformanceData({
  accountKind,
  corporateActions = [],
  positions,
  transactions,
  valuationSnapshots,
}: BuildAccountDetailPerformanceDataInput): AccountDetailPerformanceData {
  const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
    transactions,
    valuationSnapshots,
    positions,
    accountKind,
    { corporateActions },
  );
  const latestAccountValuation = createPortfolioCurrentAccountValuationPoint(
    accountValuationTimeline[0],
    calculatePortfolioAccountCashBalance(accountKind, transactions),
    accountKind,
  );
  const annualPerformanceInput = selectPortfolioAnnualPerformanceInput(
    accountValuationTimeline,
    transactions,
    {
      flowKindResolver: (transaction) =>
        getPortfolioAccountAnnualPerformanceFlowKind(accountKind, transaction),
      netCashContributionFlowKindResolver: (transaction) =>
        getPortfolioAccountAnnualPerformanceFlowKind(accountKind, transaction),
      scope: 'account',
    },
  );

  return {
    accountValuationTimeline: downsamplePortfolioChartTimeline(
      accountValuationTimeline,
    ),
    annualPerformanceRows: serializeAnnualPerformanceSectionRows(
      calculatePortfolioAnnualPerformance(
        annualPerformanceInput.timeline,
        annualPerformanceInput.transactions,
        {
          flowKindResolver: (transaction) =>
            getPortfolioAccountAnnualPerformanceFlowKind(
              accountKind,
              transaction,
            ),
          netCashContributionFlowKindResolver: (transaction) =>
            getPortfolioAccountAnnualPerformanceFlowKind(
              accountKind,
              transaction,
            ),
          scope: 'account',
        },
      ),
    ),
    latestAccountValuation,
  };
}

/**
 * Builds the account-level measurable investment timeline used by lazy-loaded
 * latent gain charts.
 *
 * @param input Account kind plus ledger, position, and valuation source rows.
 * @returns Downsampled invested-value timeline sorted newest first.
 */
export function buildAccountDetailInvestmentValueTimeline({
  accountKind,
  corporateActions = [],
  positions,
  transactions,
  valuationSnapshots,
}: BuildAccountDetailPerformanceDataInput): PortfolioInvestmentValueTimelinePoint[] {
  return downsamplePortfolioChartTimeline(
    calculatePortfolioInvestmentValueTimeline(
      [
        {
          accountKind,
          corporateActions,
          positions,
          transactions,
          valuationSnapshots,
        },
      ],
      { maxTimelinePoints: 80 },
    ),
  );
}
