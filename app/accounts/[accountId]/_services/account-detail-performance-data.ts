/**
 * @fileoverview Server-side account valuation timeline and annual performance
 * summary builder for the account detail route.
 */

import type { AnnualPerformanceSectionRow } from '@/components/portfolio/annual-performance-section';
import { calculatePortfolioAnnualPerformance } from '@/lib/portfolio/portfolio-annual-performance';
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

  return {
    accountValuationTimeline,
    annualPerformanceRows: calculatePortfolioAnnualPerformance(
      accountValuationTimeline,
      transactions,
      { scope: 'account' },
    ).map(serializeAnnualPerformanceRow),
    latestAccountValuation: accountValuationTimeline[0] ?? null,
  };
}

function serializeAnnualPerformanceRow(
  row: ReturnType<typeof calculatePortfolioAnnualPerformance>[number],
): AnnualPerformanceSectionRow {
  return {
    ...row,
    endValue: row.endValue?.toString() ?? null,
    gainLossAmount: row.gainLossAmount?.toString() ?? null,
    netContributionsAmount: row.netContributionsAmount.toString(),
    startValue: row.startValue?.toString() ?? null,
  };
}
