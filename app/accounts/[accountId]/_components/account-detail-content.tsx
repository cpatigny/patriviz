'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * table controls and mutation dialogs.
 */

import dynamic from 'next/dynamic';
import { useSyncExternalStore } from 'react';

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
import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';
import { useAccountDetailLocalPositions } from '../_hooks/use-account-detail-local-positions';

const PositionsSection = dynamic(() =>
  import('./positions-section').then((module) => module.PositionsSection),
);
const TransactionsSection = dynamic(() =>
  import('./transactions-section').then((module) => module.TransactionsSection),
);
const ValuationHistorySection = dynamic(() =>
  import('./valuations-section').then(
    (module) => module.ValuationHistorySection,
  ),
);

type AccountDetailContentProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt: string;
  canUsePortfolioImports?: boolean;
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
  accountOpenedAt,
  canUsePortfolioImports = true,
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
  const hydrated = useHydrated();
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
  const activePanel =
    initialTab === ACCOUNT_DETAIL_TAB_VALUES.transactions ? (
      <TransactionsSection
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        canUsePortfolioImports={canUsePortfolioImports}
        hasAnyTransactions={hasAnyTransactions}
        positions={activePositions}
        readOnly={readOnly}
        serverHistory={transactionHistory}
        transactionKindOptions={transactionKindOptions}
        transactions={transactionHistory?.transactions ?? []}
      />
    ) : initialTab === ACCOUNT_DETAIL_TAB_VALUES.valuations ? (
      <ValuationHistorySection
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        canUsePortfolioImports={canUsePortfolioImports}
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
    ) : (
      <PositionsSection
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        canUsePortfolioImports={canUsePortfolioImports}
        currency={currency}
        latestPositionValuations={latestPositionValuationsById}
        positionMetrics={positionMetricsById}
        positions={localPositions}
        readOnly={readOnly}
        onPositionCreated={addLocalPosition}
        onPositionDeleted={removeLocalPosition}
        onPositionUpdated={updateLocalPosition}
      />
    );

  return (
    <div
      data-account-detail-content=""
      data-active-account-detail-tab={initialTab}
      data-hydrated-account-detail-tab={hydrated ? initialTab : undefined}
    >
      {showOnboarding ? (
        <AccountOnboardingCard
          accountId={accountId}
          accountKind={accountKind}
          accountOpenedAt={accountOpenedAt}
          canUsePortfolioImports={canUsePortfolioImports}
          hasAnyValuationSnapshots={hasAnyValuationSnapshots}
          positions={activePositions}
          readOnly={readOnly}
          onPositionCreated={addLocalPosition}
        />
      ) : null}
      <AccountDetailTabs
        key="account-detail-tabs"
        activePanel={activePanel}
        accountKind={accountKind}
        initialTab={initialTab}
      />
    </div>
  );
}

function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
