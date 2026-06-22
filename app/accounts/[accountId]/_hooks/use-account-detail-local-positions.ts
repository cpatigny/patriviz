'use client';

/**
 * @fileoverview Local optimistic position state for the account detail route.
 */

import { useCallback, useMemo, useState } from 'react';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import {
  addMoneyAmounts,
  addScaledDecimals,
  subtractMoneyAmounts,
  subtractScaledDecimals,
} from '@/lib/portfolio/portfolio-ledger';
import { getPortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

/**
 * Maintains account-detail position rows after client-side mutations until the
 * next server payload refreshes the route.
 *
 * @param accountKind Account kind used to derive new holding defaults.
 * @param serverPositions Positions delivered by the server payload.
 * @returns Local position rows plus mutation callbacks for child controls.
 */
export function useAccountDetailLocalPositions({
  accountKind,
  serverPositions,
}: {
  accountKind: PortfolioAccountKind;
  serverPositions: readonly PortfolioPositionHoldingSummary[];
}) {
  const [createdPositions, setCreatedPositions] = useState<
    PortfolioPositionHoldingSummary[]
  >([]);
  const [positionOverrides, setPositionOverrides] = useState<
    PortfolioPositionHoldingSummary[]
  >([]);
  const [deletedPositionIds, setDeletedPositionIds] = useState<string[]>([]);

  const localPositions = useMemo(() => {
    const overridesById = new Map(
      positionOverrides.map((position) => [position.id, position]),
    );
    const deletedIds = new Set(deletedPositionIds);
    const visibleServerPositions = serverPositions
      .filter((position) => !deletedIds.has(position.id))
      .map((position) => overridesById.get(position.id) ?? position);
    const serverPositionIds = new Set(
      visibleServerPositions.map((position) => position.id),
    );
    const visibleStandaloneOverrides = positionOverrides.filter(
      (position) =>
        !deletedIds.has(position.id) && !serverPositionIds.has(position.id),
    );
    const visibleCreatedPositions = createdPositions.filter(
      (createdPosition) =>
        !deletedIds.has(createdPosition.id) &&
        !serverPositionIds.has(createdPosition.id) &&
        !overridesById.has(createdPosition.id),
    );

    return [
      ...visibleServerPositions,
      ...visibleStandaloneOverrides,
      ...visibleCreatedPositions,
    ];
  }, [
    createdPositions,
    deletedPositionIds,
    positionOverrides,
    serverPositions,
  ]);

  const activePositions = useMemo(
    () => localPositions.filter((position) => !position.isArchived),
    [localPositions],
  );

  const addLocalPosition = useCallback(
    (position: PortfolioPositionSummary) => {
      setCreatedPositions((currentPositions) =>
        currentPositions.some(
          (currentPosition) => currentPosition.id === position.id,
        )
          ? currentPositions
          : [
              ...currentPositions,
              createLocalHoldingPosition(position, accountKind),
            ],
      );
    },
    [accountKind],
  );

  const removeLocalPosition = useCallback((positionId: string) => {
    setDeletedPositionIds((currentIds) =>
      currentIds.includes(positionId)
        ? currentIds
        : [...currentIds, positionId],
    );
    setCreatedPositions((currentPositions) =>
      currentPositions.filter((position) => position.id !== positionId),
    );
    setPositionOverrides((currentPositions) =>
      currentPositions.filter((position) => position.id !== positionId),
    );
  }, []);

  const updateLocalPosition = useCallback(
    (position: PortfolioPositionSummary) => {
      setPositionOverrides((currentPositions) =>
        upsertLocalPositionOverride({
          accountKind,
          createdPositions,
          currentPositions,
          position,
          serverPositions,
        }),
      );
    },
    [accountKind, createdPositions, serverPositions],
  );

  const markLocalPositionHoldingHistory = useCallback(
    (positionId: string) => {
      setCreatedPositions((currentPositions) =>
        currentPositions.map((position) =>
          position.id === positionId
            ? { ...position, hasHoldingHistory: true }
            : position,
        ),
      );
      setPositionOverrides((currentPositions) =>
        upsertLocalPositionHoldingHistoryOverride({
          createdPositions,
          currentPositions,
          positionId,
          serverPositions,
        }),
      );
    },
    [createdPositions, serverPositions],
  );

  const applyLocalPositionTransaction = useCallback(
    (transaction: PortfolioTransactionSummary) => {
      if (!transaction.portfolioPositionId) {
        return;
      }

      setCreatedPositions((currentPositions) =>
        currentPositions.map((position) =>
          position.id === transaction.portfolioPositionId
            ? applyTransactionToLocalPosition({
                accountKind,
                position,
                transaction,
              })
            : position,
        ),
      );
      setPositionOverrides((currentPositions) =>
        upsertLocalPositionTransactionOverride({
          accountKind,
          createdPositions,
          currentPositions,
          serverPositions,
          transaction,
        }),
      );
    },
    [accountKind, createdPositions, serverPositions],
  );

  return {
    activePositions,
    addLocalPosition,
    applyLocalPositionTransaction,
    localPositions,
    markLocalPositionHoldingHistory,
    removeLocalPosition,
    updateLocalPosition,
  };
}

/**
 * Builds the zero-history holding shape needed for a newly created position
 * before the next server payload is loaded.
 *
 * @param position Created position summary returned by a mutation.
 * @param accountKind Account kind used to resolve holding behavior.
 * @returns Holding-compatible local position row.
 */
function createLocalHoldingPosition(
  position: PortfolioPositionSummary,
  accountKind: PortfolioAccountKind,
): PortfolioPositionHoldingSummary {
  const capabilities = getPortfolioPositionCapabilities(
    accountKind,
    position.assetType,
  );

  return {
    ...position,
    hasHoldingHistory: false,
    hasLinkedHistory: false,
    holdingMetric: capabilities.holdingMetric,
    holdingValue:
      capabilities.holdingMetric === 'AMOUNT' ? '0.00' : '0.00000000',
    isArchived: position.isArchived ?? false,
  };
}

function upsertLocalPositionOverride({
  accountKind,
  createdPositions,
  currentPositions,
  position,
  serverPositions,
}: {
  accountKind: PortfolioAccountKind;
  createdPositions: readonly PortfolioPositionHoldingSummary[];
  currentPositions: readonly PortfolioPositionHoldingSummary[];
  position: PortfolioPositionSummary;
  serverPositions: readonly PortfolioPositionHoldingSummary[];
}) {
  const previousPosition =
    currentPositions.find((candidate) => candidate.id === position.id) ??
    createdPositions.find((candidate) => candidate.id === position.id) ??
    serverPositions.find((candidate) => candidate.id === position.id);
  const nextPosition = previousPosition
    ? mergePositionSummaryIntoHolding(previousPosition, position)
    : createLocalHoldingPosition(position, accountKind);
  const otherPositions = currentPositions.filter(
    (candidate) => candidate.id !== position.id,
  );

  return [...otherPositions, nextPosition];
}

function mergePositionSummaryIntoHolding(
  holding: PortfolioPositionHoldingSummary,
  position: PortfolioPositionSummary,
): PortfolioPositionHoldingSummary {
  return {
    ...holding,
    ...position,
    isArchived: position.isArchived ?? holding.isArchived ?? false,
  };
}

function upsertLocalPositionHoldingHistoryOverride({
  createdPositions,
  currentPositions,
  positionId,
  serverPositions,
}: {
  createdPositions: readonly PortfolioPositionHoldingSummary[];
  currentPositions: readonly PortfolioPositionHoldingSummary[];
  positionId: string;
  serverPositions: readonly PortfolioPositionHoldingSummary[];
}): PortfolioPositionHoldingSummary[] {
  const previousPosition =
    currentPositions.find((candidate) => candidate.id === positionId) ??
    createdPositions.find((candidate) => candidate.id === positionId) ??
    serverPositions.find((candidate) => candidate.id === positionId);

  if (!previousPosition) {
    return [...currentPositions];
  }

  const otherPositions = currentPositions.filter(
    (candidate) => candidate.id !== positionId,
  );

  return [
    ...otherPositions,
    {
      ...previousPosition,
      hasHoldingHistory: true,
    },
  ];
}

function upsertLocalPositionTransactionOverride({
  accountKind,
  createdPositions,
  currentPositions,
  serverPositions,
  transaction,
}: {
  accountKind: PortfolioAccountKind;
  createdPositions: readonly PortfolioPositionHoldingSummary[];
  currentPositions: readonly PortfolioPositionHoldingSummary[];
  serverPositions: readonly PortfolioPositionHoldingSummary[];
  transaction: PortfolioTransactionSummary;
}): PortfolioPositionHoldingSummary[] {
  const previousPosition =
    currentPositions.find(
      (candidate) => candidate.id === transaction.portfolioPositionId,
    ) ??
    createdPositions.find(
      (candidate) => candidate.id === transaction.portfolioPositionId,
    ) ??
    serverPositions.find(
      (candidate) => candidate.id === transaction.portfolioPositionId,
    );

  if (!previousPosition) {
    return [...currentPositions];
  }

  const otherPositions = currentPositions.filter(
    (candidate) => candidate.id !== transaction.portfolioPositionId,
  );

  return [
    ...otherPositions,
    applyTransactionToLocalPosition({
      accountKind,
      position: previousPosition,
      transaction,
    }),
  ];
}

function applyTransactionToLocalPosition({
  accountKind,
  position,
  transaction,
}: {
  accountKind: PortfolioAccountKind;
  position: PortfolioPositionHoldingSummary;
  transaction: PortfolioTransactionSummary;
}): PortfolioPositionHoldingSummary {
  if (!isPositionHoldingTransactionKind(transaction.kind)) {
    return {
      ...position,
      hasLinkedHistory: true,
    };
  }

  const capabilities = getPortfolioPositionCapabilities(
    accountKind,
    position.assetType,
  );

  return {
    ...position,
    hasHoldingHistory: true,
    hasLinkedHistory: true,
    holdingValue:
      capabilities.holdingMetric === 'AMOUNT'
        ? applyAmountHoldingTransaction(position.holdingValue, transaction)
        : applyQuantityHoldingTransaction(position.holdingValue, transaction),
  };
}

function applyAmountHoldingTransaction(
  previousValue: string,
  transaction: PortfolioTransactionSummary,
) {
  return isPositionDecreasingTransactionKind(transaction.kind)
    ? subtractMoneyAmounts(previousValue, transaction.amount)
    : addMoneyAmounts(previousValue, transaction.amount);
}

function applyQuantityHoldingTransaction(
  previousValue: string,
  transaction: PortfolioTransactionSummary,
) {
  if (!transaction.quantity) {
    return previousValue;
  }

  return isPositionDecreasingTransactionKind(transaction.kind)
    ? subtractScaledDecimals(previousValue, transaction.quantity, 8)
    : addScaledDecimals(previousValue, transaction.quantity, 8);
}

function isPositionHoldingTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function isPositionDecreasingTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}
