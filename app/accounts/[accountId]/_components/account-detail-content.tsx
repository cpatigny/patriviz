'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * table controls and mutation dialogs.
 */

import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import type { PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';

import { AccountDetailTabs } from './account-detail-tabs';
import { AccountOnboardingCard } from './account-onboarding-card';
import type {
  AccountHistoryFilterOption,
  AccountHistoryFilterState,
} from './account-history-query';
import type { AccountDetailTabValue } from './account-detail-tab-values';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { ValuationHistorySection } from './valuations-section';
import { useAccountDetailLocalPositions } from '../_hooks/use-account-detail-local-positions';

type AccountDetailContentProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  initialTab: AccountDetailTabValue;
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
  readOnly?: boolean;
  showOnboarding?: boolean | undefined;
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
 * @param initialTab Server-rendered tab selected from the account URL.
 * @param readOnly Whether mutation controls should be hidden.
 * @returns Account detail tabs with locally updated data.
 */
export function AccountDetailContent({
  accountId,
  accountKind,
  currency,
  hasAnyTransactions,
  hasAnyValuationSnapshots,
  initialTab,
  latestPositionValuations,
  positionMetrics,
  positions,
  transactionKindOptions,
  transactionHistory,
  valuationCoverageByDate,
  valuationHistory,
  valuationPositionOptions,
  readOnly = false,
  showOnboarding = true,
}: AccountDetailContentProps) {
  const {
    activePositions,
    addLocalPosition,
    localPositions,
    removeLocalPosition,
    updateLocalPosition,
  } = useAccountDetailLocalPositions({
    accountKind,
    serverPositions: positions,
  });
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
      {showOnboarding ? (
        <AccountOnboardingCard
          accountId={accountId}
          accountKind={accountKind}
          hasAnyValuationSnapshots={hasAnyValuationSnapshots}
          positions={activePositions}
          readOnly={readOnly}
          onPositionCreated={addLocalPosition}
        />
      ) : null}
      <AccountDetailTabs
        key="account-detail-tabs"
        accountKind={accountKind}
        initialTab={initialTab}
        positions={
          <PositionsSection
            accountId={accountId}
            accountKind={accountKind}
            currency={currency}
            latestPositionValuations={latestPositionValuationsById}
            positionMetrics={positionMetricsById}
            positions={localPositions}
            readOnly={readOnly}
            onPositionCreated={addLocalPosition}
            onPositionDeleted={removeLocalPosition}
            onPositionUpdated={updateLocalPosition}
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
            coveragePositions={localPositions}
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
