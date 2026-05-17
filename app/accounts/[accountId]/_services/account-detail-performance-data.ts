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
  selectPortfolioAnnualPerformanceInput,
} from '@/lib/portfolio/portfolio-annual-performance';
import { downsamplePortfolioChartTimeline } from '@/lib/portfolio/portfolio-chart-timelines';
import { calculatePortfolioAccountValuationTimeline } from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountKind,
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
  positions,
  transactions,
  valuationSnapshots,
}: BuildAccountDetailPerformanceDataInput): AccountDetailPerformanceData {
  const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
    transactions,
    valuationSnapshots,
    positions,
    accountKind,
  );
  const annualPerformanceInput = selectPortfolioAnnualPerformanceInput(
    accountValuationTimeline,
    transactions,
    {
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
          scope: 'account',
        },
      ),
    ),
    latestAccountValuation: accountValuationTimeline[0] ?? null,
  };
}
