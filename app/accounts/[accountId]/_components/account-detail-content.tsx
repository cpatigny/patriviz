'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * table controls and mutation dialogs.
 */

import dynamic from 'next/dynamic';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  ANALYTICS_EVENTS,
  ANALYTICS_ONBOARDING_STEPS,
  ANALYTICS_SOURCES,
  captureAnalyticsEvent,
} from '@/lib/analytics/client';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioCorporateActionSummary,
} from '@/lib/types/portfolio';
import type { PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';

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
  corporateActions?: PortfolioCorporateActionSummary[];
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
 * Renders the selected account register from server-derived summaries and
 * paginated history rows.
 *
 * @param accountId Account identifier used by child mutation controls.
 * @param accountKind Account kind used for position and transaction display.
 * @param currency Account currency code.
 * @param initialTab Server-rendered tab selected from the account URL.
 * @param readOnly Whether mutation controls should be hidden.
 * @returns The selected account register with locally updated data.
 */
export function AccountDetailContent({
  accountId,
  accountKind,
  accountOpenedAt,
  canUsePortfolioImports = true,
  currentPlan = BILLING_PLANS.free,
  corporateActions = [],
  currency,
  hasFundingTransaction: hasServerFundingTransaction,
  hasAnyTransactions,
  hasAnyValuationSnapshots: hasServerAnyValuationSnapshots,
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
  const serverValuationSnapshots =
    getAccountDetailServerValuationSnapshots(valuationHistory);
  const {
    handleValuationCreated,
    handleValuationDeleted,
    handleValuationUpdated,
    latestPositionValuationsById,
    localHasAnyValuationSnapshots,
    localValuationSnapshots,
  } = useAccountDetailLocalValuations({
    hasServerAnyValuationSnapshots,
    serverLatestPositionValuations: latestPositionValuations,
    serverValuationSnapshots,
  });
  const positionMetricsById = new Map(
    positionMetrics.map((metrics) => [metrics.portfolioPositionId, metrics]),
  );
  const localIsAccountOnboarding = isAccountOnboardingPending({
    accountKind,
    hasAnyValuationSnapshots: localHasAnyValuationSnapshots,
    positions: activePositions,
    readOnly,
  });
  const onboardingWasPendingRef = useRef<boolean | null>(null);
  const hasFundingTransaction = hasAccountFundingTransaction({
    hasCreatedFundingTransaction,
    hasServerFundingTransaction,
    transactionHistory,
  });
  const handlePositionCreatedWithAnalytics = useCallback(
    (position: PortfolioPositionSummary) => {
      addLocalPosition(position);
      captureOnboardingStepCompleted({
        accountKind,
        enabled: localIsAccountOnboarding,
        step: ANALYTICS_ONBOARDING_STEPS.position,
      });
    },
    [accountKind, addLocalPosition, localIsAccountOnboarding],
  );
  const handleTransactionCreatedWithAnalytics = useCallback(
    (transaction: PortfolioTransactionSummary) => {
      handleTransactionCreated(transaction);
      captureOnboardingStepCompleted({
        accountKind,
        enabled: localIsAccountOnboarding,
        step: ANALYTICS_ONBOARDING_STEPS.transaction,
      });
    },
    [accountKind, handleTransactionCreated, localIsAccountOnboarding],
  );
  const handleValuationCreatedWithAnalytics = useCallback(
    (snapshots: PortfolioValuationSnapshotSummary[]) => {
      handleValuationCreated(snapshots);
      captureOnboardingStepCompleted({
        accountKind,
        enabled: localIsAccountOnboarding,
        step: ANALYTICS_ONBOARDING_STEPS.valuation,
      });
    },
    [accountKind, handleValuationCreated, localIsAccountOnboarding],
  );

  useEffect(() => {
    const wasPending = onboardingWasPendingRef.current;

    if (localIsAccountOnboarding && wasPending !== true) {
      captureAnalyticsEvent(ANALYTICS_EVENTS.onboardingStarted, {
        account_kind: accountKind,
        source: ANALYTICS_SOURCES.onboarding,
      });
    }

    if (wasPending === true && !localIsAccountOnboarding) {
      captureAnalyticsEvent(ANALYTICS_EVENTS.onboardingCompleted, {
        account_kind: accountKind,
        source: ANALYTICS_SOURCES.onboarding,
      });
    }

    onboardingWasPendingRef.current = localIsAccountOnboarding;
  }, [accountKind, localIsAccountOnboarding]);

  const activePanel = getAccountDetailActivePanel({
    accountId,
    accountKind,
    accountOpenedAt,
    activePositions,
    addLocalPosition: handlePositionCreatedWithAnalytics,
    canUsePortfolioImports,
    currentPlan,
    corporateActions,
    currency,
    hasFundingTransaction,
    hasAnyTransactions,
    hasAnyValuationSnapshots: localHasAnyValuationSnapshots,
    initialTab,
    isAccountOnboarding: localIsAccountOnboarding,
    latestPositionValuationsById,
    localPositions,
    onTransactionCreated: handleTransactionCreatedWithAnalytics,
    onTransactionDeleted: handleTransactionDeleted,
    onTransactionUpdated: handleTransactionUpdated,
    onValuationCreated: handleValuationCreatedWithAnalytics,
    onValuationDeleted: handleValuationDeleted,
    onValuationUpdated: handleValuationUpdated,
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
    valuationSnapshots: localValuationSnapshots,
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
          hasAnyValuationSnapshots={localHasAnyValuationSnapshots}
          positionLimitReached={positionLimitReached}
          positions={activePositions}
          readOnly={readOnly}
          onPositionCreated={handlePositionCreatedWithAnalytics}
          onTransactionCreated={handleTransactionCreatedWithAnalytics}
          onValuationsCreated={handleValuationCreatedWithAnalytics}
          transactionLimitReached={transactionLimitReached}
          valuationLimitReached={valuationLimitReached}
        />
      ) : null}
      {activePanel}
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

function captureOnboardingStepCompleted({
  accountKind,
  enabled,
  step,
}: {
  accountKind: PortfolioAccountKind;
  enabled: boolean;
  step: (typeof ANALYTICS_ONBOARDING_STEPS)[keyof typeof ANALYTICS_ONBOARDING_STEPS];
}) {
  if (!enabled) {
    return;
  }

  captureAnalyticsEvent(ANALYTICS_EVENTS.onboardingStepCompleted, {
    account_kind: accountKind,
    onboarding_step: step,
    source: ANALYTICS_SOURCES.onboarding,
  });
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

function getAccountDetailServerValuationSnapshots(
  valuationHistory: AccountDetailValuationHistoryPage | undefined,
) {
  return valuationHistory?.valuationSnapshots ?? [];
}

function useAccountDetailLocalValuations({
  hasServerAnyValuationSnapshots,
  serverLatestPositionValuations,
  serverValuationSnapshots,
}: {
  hasServerAnyValuationSnapshots: boolean;
  serverLatestPositionValuations: readonly PortfolioPositionLatestValuationSummary[];
  serverValuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
}) {
  const [createdSnapshots, setCreatedSnapshots] = useState<
    PortfolioValuationSnapshotSummary[]
  >([]);
  const [snapshotOverrides, setSnapshotOverrides] = useState<
    PortfolioValuationSnapshotSummary[]
  >([]);
  const [deletedSnapshotIds, setDeletedSnapshotIds] = useState<string[]>([]);

  const localValuationSnapshots = useMemo(
    () =>
      createLocalValuationSnapshots({
        createdSnapshots,
        deletedSnapshotIds,
        serverValuationSnapshots,
        snapshotOverrides,
      }),
    [
      createdSnapshots,
      deletedSnapshotIds,
      serverValuationSnapshots,
      snapshotOverrides,
    ],
  );
  const latestPositionValuationsById = useMemo(
    () =>
      createLocalLatestPositionValuationsById({
        createdSnapshots,
        deletedSnapshotIds,
        localValuationSnapshots,
        serverLatestPositionValuations,
        serverValuationSnapshots,
        snapshotOverrides,
      }),
    [
      createdSnapshots,
      deletedSnapshotIds,
      localValuationSnapshots,
      serverLatestPositionValuations,
      serverValuationSnapshots,
      snapshotOverrides,
    ],
  );
  const handleValuationCreated = useCallback(
    (snapshots: PortfolioValuationSnapshotSummary[]) => {
      setCreatedSnapshots((currentSnapshots) => [
        ...snapshots,
        ...currentSnapshots.filter(
          (currentSnapshot) =>
            !snapshots.some((snapshot) => snapshot.id === currentSnapshot.id),
        ),
      ]);
    },
    [],
  );
  const handleValuationDeleted = useCallback((snapshotId: string) => {
    setDeletedSnapshotIds((currentIds) =>
      currentIds.includes(snapshotId)
        ? currentIds
        : [...currentIds, snapshotId],
    );
    setCreatedSnapshots((currentSnapshots) =>
      currentSnapshots.filter((snapshot) => snapshot.id !== snapshotId),
    );
    setSnapshotOverrides((currentSnapshots) =>
      currentSnapshots.filter((snapshot) => snapshot.id !== snapshotId),
    );
  }, []);
  const handleValuationUpdated = useCallback(
    (
      snapshot: PortfolioValuationSnapshotSummary,
      deletedSnapshotIds: string[],
    ) => {
      setDeletedSnapshotIds((currentIds) => [
        ...currentIds,
        ...deletedSnapshotIds.filter(
          (snapshotId) => !currentIds.includes(snapshotId),
        ),
      ]);
      setSnapshotOverrides((currentSnapshots) => [
        snapshot,
        ...currentSnapshots.filter(
          (currentSnapshot) =>
            currentSnapshot.id !== snapshot.id &&
            !deletedSnapshotIds.includes(currentSnapshot.id),
        ),
      ]);
    },
    [],
  );

  return {
    handleValuationCreated,
    handleValuationDeleted,
    handleValuationUpdated,
    latestPositionValuationsById,
    localHasAnyValuationSnapshots:
      localValuationSnapshots.length > 0 ||
      (serverValuationSnapshots.length === 0 &&
        (serverLatestPositionValuations.length > 0 ||
          hasServerAnyValuationSnapshots)),
    localValuationSnapshots,
  };
}

function createLocalValuationSnapshots({
  createdSnapshots,
  deletedSnapshotIds,
  serverValuationSnapshots,
  snapshotOverrides,
}: {
  createdSnapshots: readonly PortfolioValuationSnapshotSummary[];
  deletedSnapshotIds: readonly string[];
  serverValuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
  snapshotOverrides: readonly PortfolioValuationSnapshotSummary[];
}) {
  const deletedIds = new Set(deletedSnapshotIds);
  const overridesById = new Map(
    snapshotOverrides.map((snapshot) => [snapshot.id, snapshot]),
  );
  const visibleServerSnapshots = serverValuationSnapshots
    .filter((snapshot) => !deletedIds.has(snapshot.id))
    .map((snapshot) => overridesById.get(snapshot.id) ?? snapshot);
  const visibleServerSnapshotIds = new Set(
    visibleServerSnapshots.map((snapshot) => snapshot.id),
  );
  const visibleOverrides = snapshotOverrides.filter(
    (snapshot) =>
      !deletedIds.has(snapshot.id) &&
      !visibleServerSnapshotIds.has(snapshot.id),
  );
  const visibleCreatedSnapshots = createdSnapshots.filter(
    (snapshot) =>
      !deletedIds.has(snapshot.id) &&
      !visibleServerSnapshotIds.has(snapshot.id) &&
      !overridesById.has(snapshot.id),
  );

  return [
    ...visibleCreatedSnapshots,
    ...visibleOverrides,
    ...visibleServerSnapshots,
  ];
}

function createLocalLatestPositionValuationsById({
  createdSnapshots,
  deletedSnapshotIds,
  localValuationSnapshots,
  serverLatestPositionValuations,
  serverValuationSnapshots,
  snapshotOverrides,
}: {
  createdSnapshots: readonly PortfolioValuationSnapshotSummary[];
  deletedSnapshotIds: readonly string[];
  localValuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
  serverLatestPositionValuations: readonly PortfolioPositionLatestValuationSummary[];
  serverValuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
  snapshotOverrides: readonly PortfolioValuationSnapshotSummary[];
}) {
  const latestValuationsById = new Map(
    serverLatestPositionValuations.map((valuation) => [
      valuation.portfolioPositionId,
      valuation,
    ]),
  );
  const touchedPositionIds = getTouchedValuationPositionIds({
    createdSnapshots,
    deletedSnapshotIds,
    serverValuationSnapshots,
    snapshotOverrides,
  });

  for (const positionId of touchedPositionIds) {
    latestValuationsById.delete(positionId);

    const latestSnapshot = localValuationSnapshots
      .filter((snapshot) => snapshot.portfolioPositionId === positionId)
      .sort(compareValuationSnapshotsNewestFirst)[0];

    if (latestSnapshot) {
      latestValuationsById.set(positionId, {
        portfolioPositionId: latestSnapshot.portfolioPositionId,
        valuedAt: latestSnapshot.valuedAt,
        value: latestSnapshot.value,
      });
    }
  }

  return latestValuationsById;
}

function getTouchedValuationPositionIds({
  createdSnapshots,
  deletedSnapshotIds,
  serverValuationSnapshots,
  snapshotOverrides,
}: {
  createdSnapshots: readonly PortfolioValuationSnapshotSummary[];
  deletedSnapshotIds: readonly string[];
  serverValuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
  snapshotOverrides: readonly PortfolioValuationSnapshotSummary[];
}) {
  const touchedPositionIds = new Set<string>();

  for (const snapshot of [...createdSnapshots, ...snapshotOverrides]) {
    touchedPositionIds.add(snapshot.portfolioPositionId);
  }

  const deletedIds = new Set(deletedSnapshotIds);

  for (const snapshot of serverValuationSnapshots) {
    if (deletedIds.has(snapshot.id)) {
      touchedPositionIds.add(snapshot.portfolioPositionId);
    }
  }

  return touchedPositionIds;
}

function compareValuationSnapshotsNewestFirst(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  const timeDifference = right.valuedAt.getTime() - left.valuedAt.getTime();

  if (timeDifference !== 0) {
    return timeDifference;
  }

  return left.id.localeCompare(right.id);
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
  corporateActions,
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
  onValuationCreated,
  onValuationDeleted,
  onValuationUpdated,
  transactionHistory,
  transactionKindOptions,
  transactionLimitReached,
  updateLocalPosition,
  valuationCoverageByDate,
  valuationHistory,
  valuationSnapshots,
  valuationPositionOptions,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt: string;
  activePositions: PortfolioPositionHoldingSummary[];
  addLocalPosition: (position: PortfolioPositionSummary) => void;
  canUsePortfolioImports: boolean;
  corporateActions: PortfolioCorporateActionSummary[];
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
  onValuationCreated: (snapshots: PortfolioValuationSnapshotSummary[]) => void;
  onValuationDeleted: (snapshotId: string) => void;
  onValuationUpdated: (
    snapshot: PortfolioValuationSnapshotSummary,
    deletedSnapshotIds: string[],
  ) => void;
  transactionHistory?: AccountDetailTransactionHistoryPage | undefined;
  transactionKindOptions: AccountHistoryFilterOption[];
  transactionLimitReached: boolean;
  updateLocalPosition: (position: PortfolioPositionSummary) => void;
  valuationCoverageByDate:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationHistory?: AccountDetailValuationHistoryPage | undefined;
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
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
        corporateActions={corporateActions}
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
        valuationSnapshots={valuationSnapshots}
        valuationLimitReached={valuationLimitReached}
        onValuationDeleted={onValuationDeleted}
        onValuationUpdated={onValuationUpdated}
        onValuationsCreated={onValuationCreated}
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
