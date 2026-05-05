'use client';

/**
 * @fileoverview Client-side account detail content state for immediate local
 * updates after portfolio mutations.
 */

import { useMemo, useState } from 'react';

import { calculatePortfolioPositionHoldings } from '@/lib/portfolio/portfolio-transactions';
import { calculateLatestPortfolioPositionValuations } from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { AccountDetailTabs } from './account-detail-tabs';
import { PositionsSection } from './positions-section';
import { TransactionsSection } from './transactions-section';
import { ValuationHistorySection } from './valuations-section';

type AccountDetailContentProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  initialPositionShells: PortfolioPositionSummary[];
  initialTransactions: PortfolioTransactionSummary[];
  initialValuationSnapshots: PortfolioValuationSnapshotSummary[];
  readOnly?: boolean;
};

/**
 * Holds the account-detail tab data locally so successful mutations can be
 * reflected immediately while the router refresh reconciles with the server.
 *
 * @param accountId Account identifier used by child mutation controls.
 * @param accountKind Account kind used for position and transaction display.
 * @param currency Account currency code.
 * @param initialPositionShells Server-rendered position shells.
 * @param initialTransactions Server-rendered transactions.
 * @param initialValuationSnapshots Server-rendered valuation snapshots.
 * @param readOnly Whether mutation controls should be hidden.
 * @returns Account detail tabs with locally updated data.
 */
export function AccountDetailContent({
  accountId,
  accountKind,
  currency,
  initialPositionShells,
  initialTransactions,
  initialValuationSnapshots,
  readOnly = false,
}: AccountDetailContentProps) {
  const initialPositionShellsVersion = getCollectionVersion(
    initialPositionShells,
  );
  const initialTransactionsVersion = getCollectionVersion(initialTransactions);
  const initialValuationSnapshotsVersion = getCollectionVersion(
    initialValuationSnapshots,
  );
  const [positionShellsVersion, setPositionShellsVersion] = useState(
    initialPositionShellsVersion,
  );
  const [transactionsVersion, setTransactionsVersion] = useState(
    initialTransactionsVersion,
  );
  const [valuationSnapshotsVersion, setValuationSnapshotsVersion] = useState(
    initialValuationSnapshotsVersion,
  );
  const [positionShellsState, setPositionShells] = useState(
    initialPositionShells,
  );
  const [transactionsState, setTransactions] = useState(initialTransactions);
  const [valuationSnapshotsState, setValuationSnapshots] = useState(
    initialValuationSnapshots,
  );

  let positionShells = positionShellsState;
  let transactions = transactionsState;
  let valuationSnapshots = valuationSnapshotsState;

  if (positionShellsVersion !== initialPositionShellsVersion) {
    positionShells = initialPositionShells;
    setPositionShellsVersion(initialPositionShellsVersion);
    setPositionShells(initialPositionShells);
  }

  if (transactionsVersion !== initialTransactionsVersion) {
    transactions = initialTransactions;
    setTransactionsVersion(initialTransactionsVersion);
    setTransactions(initialTransactions);
  }

  if (valuationSnapshotsVersion !== initialValuationSnapshotsVersion) {
    valuationSnapshots = initialValuationSnapshots;
    setValuationSnapshotsVersion(initialValuationSnapshotsVersion);
    setValuationSnapshots(initialValuationSnapshots);
  }

  const positions = useMemo(
    () =>
      calculatePortfolioPositionHoldings(
        accountKind,
        positionShells,
        transactions,
      ),
    [accountKind, positionShells, transactions],
  );
  const latestPositionValuations = useMemo(
    () =>
      calculateLatestPortfolioPositionValuations(
        positionShells,
        valuationSnapshots,
      ),
    [positionShells, valuationSnapshots],
  );
  const activePositionShells = useMemo(
    () => positionShells.filter((position) => !position.isArchived),
    [positionShells],
  );

  return (
    <AccountDetailTabs
      positions={
        <PositionsSection
          accountId={accountId}
          accountKind={accountKind}
          currency={currency}
          latestPositionValuations={latestPositionValuations}
          positions={positions}
          positionShells={positionShells}
          readOnly={readOnly}
          onPositionCreated={(position) =>
            setPositionShells((currentPositions) =>
              sortPositions(upsertById(currentPositions, position)),
            )
          }
          onPositionDeleted={(positionId) =>
            setPositionShells((currentPositions) =>
              currentPositions.filter((position) => position.id !== positionId),
            )
          }
          onPositionUpdated={(position) =>
            setPositionShells((currentPositions) =>
              sortPositions(upsertById(currentPositions, position)),
            )
          }
          onTransactionCreated={(transaction) =>
            setTransactions((currentTransactions) =>
              sortTransactions(upsertById(currentTransactions, transaction)),
            )
          }
        />
      }
      transactions={
        <TransactionsSection
          accountId={accountId}
          accountKind={accountKind}
          positionShells={activePositionShells}
          readOnly={readOnly}
          transactions={transactions}
          onTransactionCreated={(transaction) =>
            setTransactions((currentTransactions) =>
              sortTransactions(upsertById(currentTransactions, transaction)),
            )
          }
          onTransactionDeleted={(transactionId) =>
            setTransactions((currentTransactions) =>
              currentTransactions.filter(
                (transaction) => transaction.id !== transactionId,
              ),
            )
          }
          onTransactionUpdated={(transaction) =>
            setTransactions((currentTransactions) =>
              sortTransactions(upsertById(currentTransactions, transaction)),
            )
          }
        />
      }
      valuations={
        <ValuationHistorySection
          accountId={accountId}
          currency={currency}
          positions={activePositionShells}
          readOnly={readOnly}
          valuationSnapshots={valuationSnapshots}
          onValuationDeleted={(snapshotId) =>
            setValuationSnapshots((currentSnapshots) =>
              currentSnapshots.filter((snapshot) => snapshot.id !== snapshotId),
            )
          }
          onValuationUpdated={(snapshot, deletedSnapshotIds) =>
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
            )
          }
          onValuationsCreated={(snapshots) =>
            setValuationSnapshots((currentSnapshots) =>
              sortValuationSnapshots(
                snapshots.reduce(
                  (nextSnapshots, snapshot) =>
                    upsertById(nextSnapshots, snapshot),
                  currentSnapshots,
                ),
              ),
            )
          }
        />
      }
    />
  );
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

function getCollectionVersion(items: Array<{ id: string; updatedAt: Date }>) {
  return items
    .map((item) => `${item.id}:${item.updatedAt.toISOString()}`)
    .join(',');
}
