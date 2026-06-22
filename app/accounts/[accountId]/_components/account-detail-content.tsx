'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * table controls and mutation dialogs.
 */

import dynamic from 'next/dynamic';
import { useCallback, useState, useSyncExternalStore } from 'react';

import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import type { PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';

import { AccountDetailTabs } from './account-detail-tabs';
import { AccountOnboardingCard } from './account-onboarding-card';
import { isAccountOnboardingPending } from './account-onboarding-state';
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
  currentPlan?: BillingPlan;
  currency: string;
  hasFundingTransaction: boolean;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  initialTab: AccountDetailTabValue;
  isAccountOnboarding?: boolean;
  latestPositionValuations: PortfolioPositionLatestValuationSummary[];
  positionMetrics: PortfolioPositionMetricsSummary[];
  positionLimitReached?: boolean;
  positions: PortfolioPositionHoldingSummary[];
  transactionKindOptions: AccountHistoryFilterOption[];
  transactionHistory?: AccountDetailTransactionHistoryPage | undefined;
  transactionLimitReached?: boolean;
  valuationCoverageByDate:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationHistory?: AccountDetailValuationHistoryPage | undefined;
  valuationLimitReached?: boolean;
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
  currentPlan = BILLING_PLANS.free,
  currency,
  hasFundingTransaction: hasServerFundingTransaction,
  hasAnyTransactions,
  hasAnyValuationSnapshots,
  initialTab,
  isAccountOnboarding = false,
  latestPositionValuations,
  positionMetrics,
  positionLimitReached = false,
  positions,
  transactionKindOptions,
  transactionHistory,
  transactionLimitReached = false,
  valuationCoverageByDate,
  valuationHistory,
  valuationPositionOptions,
  valuationLimitReached = false,
  readOnly = false,
  showOnboarding = true,
}: AccountDetailContentProps) {
  const hydrated = useHydrated();
  const {
    activePositions,
    addLocalPosition,
    applyLocalPositionTransaction,
    localPositions,
    removeLocalPosition,
    revertLocalPositionTransaction,
    updateLocalPosition,
  } = useAccountDetailLocalPositions({
    accountKind,
    isAccountOnboarding,
    serverPositions: positions,
  });
  const {
    handleTransactionCreated,
    handleTransactionDeleted,
    handleTransactionUpdated,
    hasCreatedFundingTransaction,
  } = useAccountDetailLocalTransactions({
    applyLocalPositionTransaction,
    revertLocalPositionTransaction,
    transactionHistory,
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
  const localIsAccountOnboarding = isAccountOnboardingPending({
    hasAnyValuationSnapshots,
    positions: activePositions,
    readOnly,
  });
  const hasFundingTransaction = hasAccountFundingTransaction({
    hasCreatedFundingTransaction,
    hasServerFundingTransaction,
    transactionHistory,
  });
  const activePanel = getAccountDetailActivePanel({
    accountId,
    accountKind,
    accountOpenedAt,
    activePositions,
    addLocalPosition,
    canUsePortfolioImports,
    currentPlan,
    currency,
    hasFundingTransaction,
    hasAnyTransactions,
    hasAnyValuationSnapshots,
    initialTab,
    isAccountOnboarding: localIsAccountOnboarding,
    latestPositionValuationsById,
    localPositions,
    onTransactionCreated: handleTransactionCreated,
    onTransactionDeleted: handleTransactionDeleted,
    onTransactionUpdated: handleTransactionUpdated,
    positionLimitReached,
    positionMetricsById,
    readOnly,
    removeLocalPosition,
    transactionHistory,
    transactionKindOptions,
    transactionLimitReached,
    updateLocalPosition,
    valuationCoverageByDate,
    valuationHistory,
    valuationLimitReached,
    valuationPositionOptions,
  });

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
          currentPlan={currentPlan}
          hasFundingTransaction={hasFundingTransaction}
          hasAnyValuationSnapshots={hasAnyValuationSnapshots}
          positionLimitReached={positionLimitReached}
          positions={activePositions}
          readOnly={readOnly}
          onPositionCreated={addLocalPosition}
          onTransactionCreated={handleTransactionCreated}
          transactionLimitReached={transactionLimitReached}
          valuationLimitReached={valuationLimitReached}
        />
      ) : null}
      <AccountDetailTabs
        key={initialTab}
        activePanel={activePanel}
        accountKind={accountKind}
        initialTab={initialTab}
      />
    </div>
  );
}

function hasAccountFundingTransaction({
  hasCreatedFundingTransaction,
  hasServerFundingTransaction,
  transactionHistory,
}: {
  hasCreatedFundingTransaction: boolean;
  hasServerFundingTransaction: boolean;
  transactionHistory: AccountDetailTransactionHistoryPage | undefined;
}) {
  if (hasCreatedFundingTransaction || hasServerFundingTransaction) {
    return true;
  }

  return (transactionHistory?.transactions ?? []).some(
    (transaction) =>
      transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  );
}

function useAccountDetailLocalTransactions({
  applyLocalPositionTransaction,
  revertLocalPositionTransaction,
  transactionHistory,
}: {
  applyLocalPositionTransaction: (
    transaction: PortfolioTransactionSummary,
  ) => void;
  revertLocalPositionTransaction: (
    transaction: PortfolioTransactionSummary,
  ) => void;
  transactionHistory: AccountDetailTransactionHistoryPage | undefined;
}) {
  const [hasCreatedFundingTransaction, setHasCreatedFundingTransaction] =
    useState(false);
  const [localTransactions, setLocalTransactions] = useState<
    PortfolioTransactionSummary[]
  >([]);
  const handleTransactionCreated = useCallback(
    (transaction: PortfolioTransactionSummary) => {
      if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit) {
        setHasCreatedFundingTransaction(true);
      }

      setLocalTransactions((currentTransactions) => [
        transaction,
        ...currentTransactions.filter(
          (currentTransaction) => currentTransaction.id !== transaction.id,
        ),
      ]);

      if (transaction.portfolioPositionId) {
        applyLocalPositionTransaction(transaction);
      }
    },
    [applyLocalPositionTransaction],
  );
  const handleTransactionDeleted = useCallback(
    (transactionId: string) => {
      const deletedTransaction = findAccountDetailTransactionById({
        localTransactions,
        transactionHistory,
        transactionId,
      });

      if (deletedTransaction?.portfolioPositionId) {
        revertLocalPositionTransaction(deletedTransaction);
      }

      setLocalTransactions((currentTransactions) =>
        currentTransactions.filter(
          (transaction) => transaction.id !== transactionId,
        ),
      );
    },
    [localTransactions, revertLocalPositionTransaction, transactionHistory],
  );
  const handleTransactionUpdated = useCallback(
    (transaction: PortfolioTransactionSummary) => {
      const previousTransaction = findAccountDetailTransactionById({
        localTransactions,
        transactionHistory,
        transactionId: transaction.id,
      });

      if (previousTransaction?.portfolioPositionId) {
        revertLocalPositionTransaction(previousTransaction);
      }

      if (transaction.portfolioPositionId) {
        applyLocalPositionTransaction(transaction);
      }

      setLocalTransactions((currentTransactions) => [
        transaction,
        ...currentTransactions.filter(
          (currentTransaction) => currentTransaction.id !== transaction.id,
        ),
      ]);
    },
    [
      applyLocalPositionTransaction,
      localTransactions,
      revertLocalPositionTransaction,
      transactionHistory,
    ],
  );

  return {
    handleTransactionCreated,
    handleTransactionDeleted,
    handleTransactionUpdated,
    hasCreatedFundingTransaction,
  };
}

function findAccountDetailTransactionById({
  localTransactions,
  transactionHistory,
  transactionId,
}: {
  localTransactions: PortfolioTransactionSummary[];
  transactionHistory: AccountDetailTransactionHistoryPage | undefined;
  transactionId: string;
}) {
  return (
    localTransactions.find((transaction) => transaction.id === transactionId) ??
    transactionHistory?.transactions.find(
      (transaction) => transaction.id === transactionId,
    )
  );
}

function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

function getAccountDetailActivePanel({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositions,
  addLocalPosition,
  canUsePortfolioImports,
  currentPlan,
  currency,
  hasFundingTransaction,
  hasAnyTransactions,
  hasAnyValuationSnapshots,
  initialTab,
  isAccountOnboarding,
  latestPositionValuationsById,
  localPositions,
  positionLimitReached,
  positionMetricsById,
  readOnly,
  removeLocalPosition,
  onTransactionCreated,
  onTransactionDeleted,
  onTransactionUpdated,
  transactionHistory,
  transactionKindOptions,
  transactionLimitReached,
  updateLocalPosition,
  valuationCoverageByDate,
  valuationHistory,
  valuationPositionOptions,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt: string;
  activePositions: PortfolioPositionHoldingSummary[];
  addLocalPosition: (position: PortfolioPositionSummary) => void;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  currency: string;
  hasFundingTransaction: boolean;
  hasAnyTransactions: boolean;
  hasAnyValuationSnapshots: boolean;
  initialTab: AccountDetailTabValue;
  isAccountOnboarding: boolean;
  latestPositionValuationsById: Map<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  localPositions: PortfolioPositionHoldingSummary[];
  positionLimitReached: boolean;
  positionMetricsById: Map<string, PortfolioPositionMetricsSummary>;
  readOnly: boolean;
  removeLocalPosition: (positionId: string) => void;
  onTransactionCreated: (transaction: PortfolioTransactionSummary) => void;
  onTransactionDeleted: (transactionId: string) => void;
  onTransactionUpdated: (transaction: PortfolioTransactionSummary) => void;
  transactionHistory?: AccountDetailTransactionHistoryPage | undefined;
  transactionKindOptions: AccountHistoryFilterOption[];
  transactionLimitReached: boolean;
  updateLocalPosition: (position: PortfolioPositionSummary) => void;
  valuationCoverageByDate:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationHistory?: AccountDetailValuationHistoryPage | undefined;
  valuationPositionOptions: AccountHistoryFilterOption[];
  valuationLimitReached: boolean;
}) {
  if (initialTab === ACCOUNT_DETAIL_TAB_VALUES.transactions) {
    return (
      <TransactionsSection
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        canUsePortfolioImports={canUsePortfolioImports}
        currentPlan={currentPlan}
        hasAnyTransactions={hasAnyTransactions}
        positions={activePositions}
        readOnly={readOnly}
        serverHistory={transactionHistory}
        transactionKindOptions={transactionKindOptions}
        transactionLimitReached={transactionLimitReached}
        transactions={transactionHistory?.transactions ?? []}
        onTransactionCreated={onTransactionCreated}
        onTransactionDeleted={onTransactionDeleted}
        onTransactionUpdated={onTransactionUpdated}
      />
    );
  }

  if (initialTab === ACCOUNT_DETAIL_TAB_VALUES.valuations) {
    return (
      <ValuationHistorySection
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        canUsePortfolioImports={canUsePortfolioImports}
        currentPlan={currentPlan}
        coveragePositions={localPositions}
        currency={currency}
        hasAnyValuationSnapshots={hasAnyValuationSnapshots}
        isAccountOnboarding={isAccountOnboarding}
        positionLimitReached={positionLimitReached}
        positions={activePositions}
        readOnly={readOnly}
        serverHistory={valuationHistory}
        valuationCoverageByDate={valuationCoverageByDate}
        valuationPositionOptions={valuationPositionOptions}
        valuationSnapshots={valuationHistory?.valuationSnapshots ?? []}
        valuationLimitReached={valuationLimitReached}
      />
    );
  }

  return (
    <PositionsSection
      accountId={accountId}
      accountKind={accountKind}
      accountOpenedAt={accountOpenedAt}
      canUsePortfolioImports={canUsePortfolioImports}
      currentPlan={currentPlan}
      currency={currency}
      hasFundingTransaction={hasFundingTransaction}
      isAccountOnboarding={isAccountOnboarding}
      latestPositionValuations={latestPositionValuationsById}
      positionMetrics={positionMetricsById}
      positionLimitReached={positionLimitReached}
      positions={localPositions}
      readOnly={readOnly}
      onPositionCreated={addLocalPosition}
      onPositionDeleted={removeLocalPosition}
      onPositionUpdated={updateLocalPosition}
      onTransactionCreated={onTransactionCreated}
      transactionLimitReached={transactionLimitReached}
    />
  );
}
