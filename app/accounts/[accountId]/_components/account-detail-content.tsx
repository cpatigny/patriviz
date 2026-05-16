'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * table controls and mutation dialogs.
 */

import type { ReactNode } from 'react';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import {
  AnnualPerformanceSection,
  type AnnualPerformanceSectionRow,
} from '@/components/portfolio/annual-performance-section';
import type { PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';

import { AccountDetailTabs } from './account-detail-tabs';
import type {
  AccountHistoryFilterOption,
  AccountHistoryFilterState,
} from './account-history-query';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { ValuationHistorySection } from './valuations-section';

type AccountDetailContentProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  annualPerformanceRows: AnnualPerformanceSectionRow[];
  currency: string;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  latestPositionValuations: PortfolioPositionLatestValuationSummary[];
  positionMetrics: PortfolioPositionMetricsSummary[];
  positions: PortfolioPositionHoldingSummary[];
  transactionKindOptions: AccountHistoryFilterOption[];
  transactionHistory?: AccountDetailTransactionHistoryPage | undefined;
  valuationCoverageByDate:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationHistory?: AccountDetailValuationHistoryPage | undefined;
  valuationPositionOptions: AccountHistoryFilterOption[];
  fiscalCard?: ReactNode;
  readOnly?: boolean;
};

type AccountDetailTransactionHistoryPage = {
  currentPage: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  totalCount: number;
  transactions: PortfolioTransactionSummary[];
};

type AccountDetailValuationHistoryPage = {
  currentPage: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  totalCount: number;
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
};

/**
 * Renders account-detail tabs from server-derived summaries and paginated
 * history rows.
 *
 * @param accountId Account identifier used by child mutation controls.
 * @param accountKind Account kind used for position and transaction display.
 * @param currency Account currency code.
 * @param fiscalCard Optional account fiscal summary inserted before tabs.
 * @param readOnly Whether mutation controls should be hidden.
 * @returns Account detail tabs with locally updated data.
 */
export function AccountDetailContent({
  accountId,
  accountKind,
  accountValuationTimeline,
  annualPerformanceRows,
  currency,
  hasAnyTransactions,
  hasAnyValuationSnapshots,
  latestPositionValuations,
  positionMetrics,
  positions,
  transactionKindOptions,
  transactionHistory,
  valuationCoverageByDate,
  valuationHistory,
  valuationPositionOptions,
  fiscalCard,
  readOnly = false,
}: AccountDetailContentProps) {
  const activePositions = positions.filter((position) => !position.isArchived);
  const latestPositionValuationsById = new Map(
    latestPositionValuations.map((valuation) => [
      valuation.portfolioPositionId,
      valuation,
    ]),
  );
  const positionMetricsById = new Map(
    positionMetrics.map((metrics) => [metrics.portfolioPositionId, metrics]),
  );

  return (
    <>
      <AnnualPerformanceSection
        currency={currency}
        rows={annualPerformanceRows}
        scope="account"
      />
      {fiscalCard}
      <AccountDetailTabs
        accountKind={accountKind}
        positions={
          <PositionsSection
            accountId={accountId}
            accountKind={accountKind}
            accountValuationTimeline={accountValuationTimeline}
            currency={currency}
            latestPositionValuations={latestPositionValuationsById}
            positionMetrics={positionMetricsById}
            positions={positions}
            readOnly={readOnly}
          />
        }
        transactions={
          <TransactionsSection
            accountId={accountId}
            accountKind={accountKind}
            hasAnyTransactions={hasAnyTransactions}
            positions={activePositions}
            readOnly={readOnly}
            serverHistory={transactionHistory}
            transactionKindOptions={transactionKindOptions}
            transactions={transactionHistory?.transactions ?? []}
          />
        }
        valuations={
          <ValuationHistorySection
            accountId={accountId}
            accountKind={accountKind}
            accountValuationTimeline={accountValuationTimeline}
            coveragePositions={positions}
            currency={currency}
            hasAnyValuationSnapshots={hasAnyValuationSnapshots}
            positions={activePositions}
            readOnly={readOnly}
            serverHistory={valuationHistory}
            valuationCoverageByDate={valuationCoverageByDate}
            valuationPositionOptions={valuationPositionOptions}
            valuationSnapshots={valuationHistory?.valuationSnapshots ?? []}
          />
        }
      />
    </>
  );
}
