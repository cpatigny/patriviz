'use client';

import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useMemo,
  useState,
} from 'react';

import { calculatePortfolioPositionHoldings } from '@/lib/portfolio/portfolio-transactions';
import { calculatePortfolioPositionMetrics } from '@/lib/portfolio/portfolio-position-metrics';
import {
  calculateLatestPortfolioPositionValuations,
  calculatePortfolioAccountValuationTimeline,
} from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountKind,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioPositionSummary,
  PortfolioTaxExitMode,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import type { PortfolioTaxProfile } from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';

type AccountDetailLocalDataInput = {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  estimatedAt?: Date | undefined;
  initialPositionShells: PortfolioPositionSummary[];
  initialTransactions: PortfolioTransactionSummary[];
  initialValuationSnapshots: PortfolioValuationSnapshotSummary[];
  openedAt?: Date | undefined;
  perAnnuityStartAge?: number | null | undefined;
  perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
  perContributionDeductibility?:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps?: number | null | undefined;
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
  taxLots?: readonly PortfolioTaxLotSummary[] | undefined;
  taxProfile?: PortfolioTaxProfile | undefined;
};

/**
 * Owns account-detail optimistic local data and derived portfolio summaries.
 *
 * @param input Server-rendered account data and account kind.
 * @returns Derived account data plus mutation handlers used by tab sections.
 */
export function useAccountDetailLocalData({
  accountId,
  accountKind,
  accountName,
  estimatedAt,
  initialPositionShells,
  initialTransactions,
  initialValuationSnapshots,
  openedAt,
  perAnnuityStartAge,
  perAnnuityType,
  perContributionDeductibility,
  perDeductedContributionShareBps,
  taxExitMode,
  taxLots = [],
  taxProfile,
}: AccountDetailLocalDataInput) {
  const [positionShells, setPositionShells] = useServerReconciledCollection(
    initialPositionShells,
  );
  const [transactions, setTransactions] =
    useServerReconciledCollection(initialTransactions);
  const [valuationSnapshots, setValuationSnapshots] =
    useServerReconciledCollection(initialValuationSnapshots);

  const positions = useMemo(
    () =>
      calculatePortfolioPositionHoldings(
        accountKind,
        positionShells,
        transactions,
        valuationSnapshots,
      ),
    [accountKind, positionShells, transactions, valuationSnapshots],
  );
  const latestPositionValuations = useMemo(
    () =>
      calculateLatestPortfolioPositionValuations(
        positionShells,
        valuationSnapshots,
      ),
    [positionShells, valuationSnapshots],
  );
  const accountValuationTimeline = useMemo(
    () =>
      calculatePortfolioAccountValuationTimeline(
        transactions,
        valuationSnapshots,
        positionShells,
        accountKind,
      ),
    [accountKind, positionShells, transactions, valuationSnapshots],
  );
  const positionMetrics = useMemo(
    () =>
      calculatePortfolioPositionMetrics({
        accountId,
        accountKind,
        accountName,
        estimatedAt,
        openedAt,
        perAnnuityStartAge,
        perAnnuityType,
        perContributionDeductibility,
        perDeductedContributionShareBps,
        positions: positionShells,
        taxExitMode,
        taxLots,
        taxProfile,
        transactions,
        valuationSnapshots,
      }),
    [
      accountId,
      accountKind,
      accountName,
      estimatedAt,
      openedAt,
      perAnnuityStartAge,
      perAnnuityType,
      perContributionDeductibility,
      perDeductedContributionShareBps,
      positionShells,
      taxExitMode,
      taxLots,
      taxProfile,
      transactions,
      valuationSnapshots,
    ],
  );
  const activePositionShells = useMemo(
    () => positionShells.filter((position) => !position.isArchived),
    [positionShells],
  );
  const activePositions = useMemo(
    () => positions.filter((position) => !position.isArchived),
    [positions],
  );

  return {
    accountValuationTimeline,
    activePositions,
    activePositionShells,
    latestPositionValuations,
    positionMetrics,
    positionShells,
    positions,
    transactions,
    valuationSnapshots,
    handlePositionCreated: (position: PortfolioPositionSummary) => {
      setPositionShells((currentPositions) =>
        sortPositions(upsertById(currentPositions, position)),
      );
    },
    handlePositionDeleted: (positionId: string) => {
      setPositionShells((currentPositions) =>
        currentPositions.filter((position) => position.id !== positionId),
      );
    },
    handlePositionUpdated: (position: PortfolioPositionSummary) => {
      setPositionShells((currentPositions) =>
        sortPositions(upsertById(currentPositions, position)),
      );
    },
    handleTransactionCreated: (transaction: PortfolioTransactionSummary) => {
      setTransactions((currentTransactions) =>
        sortTransactions(upsertById(currentTransactions, transaction)),
      );
    },
    handleTransactionDeleted: (transactionId: string) => {
      setTransactions((currentTransactions) =>
        currentTransactions.filter(
          (transaction) => transaction.id !== transactionId,
        ),
      );
    },
    handleTransactionUpdated: (transaction: PortfolioTransactionSummary) => {
      setTransactions((currentTransactions) =>
        sortTransactions(upsertById(currentTransactions, transaction)),
      );
    },
    handleValuationDeleted: (snapshotId: string) => {
      setValuationSnapshots((currentSnapshots) =>
        currentSnapshots.filter((snapshot) => snapshot.id !== snapshotId),
      );
    },
    handleValuationUpdated: (
      snapshot: PortfolioValuationSnapshotSummary,
      deletedSnapshotIds: string[],
    ) => {
      setValuationSnapshots((currentSnapshots) =>
        sortValuationSnapshots(
          upsertById(
            currentSnapshots.filter(
              (currentSnapshot) =>
                !deletedSnapshotIds.includes(currentSnapshot.id),
            ),
            snapshot,
          ),
        ),
      );
    },
    handleValuationsCreated: (
      snapshots: PortfolioValuationSnapshotSummary[],
    ) => {
      setValuationSnapshots((currentSnapshots) =>
        sortValuationSnapshots(
          snapshots.reduce(
            (nextSnapshots, snapshot) => upsertById(nextSnapshots, snapshot),
            currentSnapshots,
          ),
        ),
      );
    },
  };
}

function upsertById<TItem extends { id: string }>(
  items: readonly TItem[],
  nextItem: TItem,
) {
  const existingIndex = items.findIndex((item) => item.id === nextItem.id);

  if (existingIndex === -1) {
    return [nextItem, ...items];
  }

  return items.map((item, index) =>
    index === existingIndex ? nextItem : item,
  );
}

function sortPositions(positions: readonly PortfolioPositionSummary[]) {
  return [...positions].sort(
    (firstPosition, secondPosition) =>
      firstPosition.createdAt.getTime() - secondPosition.createdAt.getTime() ||
      firstPosition.id.localeCompare(secondPosition.id),
  );
}

function sortTransactions(
  transactions: readonly PortfolioTransactionSummary[],
) {
  return [...transactions].sort(
    (firstTransaction, secondTransaction) =>
      secondTransaction.executedAt.getTime() -
        firstTransaction.executedAt.getTime() ||
      secondTransaction.createdAt.getTime() -
        firstTransaction.createdAt.getTime() ||
      secondTransaction.id.localeCompare(firstTransaction.id),
  );
}

function sortValuationSnapshots(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  return [...snapshots].sort(
    (firstSnapshot, secondSnapshot) =>
      secondSnapshot.valuedAt.getTime() - firstSnapshot.valuedAt.getTime() ||
      secondSnapshot.createdAt.getTime() - firstSnapshot.createdAt.getTime() ||
      secondSnapshot.id.localeCompare(firstSnapshot.id),
  );
}

/**
 * Keeps an optimistic local collection in sync with refreshed server data
 * without mutating React state during render.
 *
 * @param initialItems Latest server-rendered collection.
 * @returns The currently displayed collection and a local optimistic setter.
 */
function useServerReconciledCollection<
  TItem extends { id: string; updatedAt: Date },
>(initialItems: TItem[]): [TItem[], Dispatch<SetStateAction<TItem[]>>] {
  const initialVersion = useMemo(
    () => getCollectionVersion(initialItems),
    [initialItems],
  );
  const [optimisticState, setOptimisticState] = useState<{
    items: TItem[];
    version: string;
  } | null>(null);
  const items =
    optimisticState?.version === initialVersion
      ? optimisticState.items
      : initialItems;

  const setItems = useCallback<Dispatch<SetStateAction<TItem[]>>>(
    (nextItems) => {
      setOptimisticState({
        items: typeof nextItems === 'function' ? nextItems(items) : nextItems,
        version: initialVersion,
      });
    },
    [initialVersion, items],
  );

  return [items, setItems];
}

function getCollectionVersion(items: Array<{ id: string; updatedAt: Date }>) {
  return items
    .map((item) => `${item.id}:${item.updatedAt.toISOString()}`)
    .join(',');
}
