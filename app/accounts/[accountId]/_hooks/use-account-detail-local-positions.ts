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
 * @param isAccountOnboarding Whether the account is still in its setup flow.
 * @param serverPositions Positions delivered by the server payload.
 * @returns Local position rows plus mutation callbacks for child controls.
 */
export function useAccountDetailLocalPositions({
  accountKind,
  isAccountOnboarding = false,
  serverPositions,
}: {
  accountKind: PortfolioAccountKind;
  isAccountOnboarding?: boolean;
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

  const revertLocalPositionTransaction = useCallback(
    (transaction: PortfolioTransactionSummary) => {
      if (!transaction.portfolioPositionId) {
        return;
      }

      setCreatedPositions((currentPositions) =>
        currentPositions.map((position) =>
          position.id === transaction.portfolioPositionId
            ? restoreRevertedPositionHistory({
                position: applyTransactionToLocalPosition({
                  accountKind,
                  mode: 'revert',
                  position,
                  transaction,
                }),
                isAccountOnboarding,
                serverPosition: serverPositions.find(
                  (candidate) =>
                    candidate.id === transaction.portfolioPositionId,
                ),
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
          isAccountOnboarding,
          mode: 'revert',
          serverPositions,
          transaction,
        }),
      );
    },
    [accountKind, createdPositions, isAccountOnboarding, serverPositions],
  );

  return {
    activePositions,
    addLocalPosition,
    applyLocalPositionTransaction,
    localPositions,
    markLocalPositionHoldingHistory,
    removeLocalPosition,
    revertLocalPositionTransaction,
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
    latestHoldingTransactionAt: null,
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
  isAccountOnboarding,
  mode = 'apply',
  serverPositions,
  transaction,
}: {
  accountKind: PortfolioAccountKind;
  createdPositions: readonly PortfolioPositionHoldingSummary[];
  currentPositions: readonly PortfolioPositionHoldingSummary[];
  isAccountOnboarding?: boolean;
  mode?: 'apply' | 'revert';
  serverPositions: readonly PortfolioPositionHoldingSummary[];
  transaction: PortfolioTransactionSummary;
}): PortfolioPositionHoldingSummary[] {
  const serverPosition = serverPositions.find(
    (candidate) => candidate.id === transaction.portfolioPositionId,
  );
  const previousPosition =
    currentPositions.find(
      (candidate) => candidate.id === transaction.portfolioPositionId,
    ) ??
    createdPositions.find(
      (candidate) => candidate.id === transaction.portfolioPositionId,
    ) ??
    serverPosition;

  if (!previousPosition) {
    return [...currentPositions];
  }

  const otherPositions = currentPositions.filter(
    (candidate) => candidate.id !== transaction.portfolioPositionId,
  );
  const nextPosition = applyTransactionToLocalPosition({
    accountKind,
    mode,
    position: previousPosition,
    transaction,
  });

  return [
    ...otherPositions,
    mode === 'revert'
      ? restoreRevertedPositionHistory({
          isAccountOnboarding: isAccountOnboarding ?? false,
          position: nextPosition,
          serverPosition,
          transaction,
        })
      : nextPosition,
  ];
}

function restoreRevertedPositionHistory({
  isAccountOnboarding,
  position,
  serverPosition,
  transaction,
}: {
  isAccountOnboarding: boolean;
  position: PortfolioPositionHoldingSummary;
  serverPosition: PortfolioPositionHoldingSummary | undefined;
  transaction: PortfolioTransactionSummary;
}): PortfolioPositionHoldingSummary {
  if (!isPositionHoldingTransactionKind(transaction.kind)) {
    return position;
  }

  if (serverPosition && position.holdingValue === serverPosition.holdingValue) {
    return {
      ...position,
      hasHoldingHistory: serverPosition.hasHoldingHistory ?? false,
      hasLinkedHistory: serverPosition.hasLinkedHistory,
      holdingMetric: serverPosition.holdingMetric,
      holdingValue: serverPosition.holdingValue,
      latestHoldingTransactionAt:
        serverPosition.latestHoldingTransactionAt ?? null,
    };
  }

  if (
    Number(position.holdingValue) === 0 &&
    (isAccountOnboarding ||
      !serverPosition ||
      isPositionIncreasingTransactionKind(transaction.kind))
  ) {
    return {
      ...position,
      hasHoldingHistory: false,
      hasLinkedHistory: false,
      latestHoldingTransactionAt: null,
    };
  }

  return position;
}

function applyTransactionToLocalPosition({
  accountKind,
  mode = 'apply',
  position,
  transaction,
}: {
  accountKind: PortfolioAccountKind;
  mode?: 'apply' | 'revert';
  position: PortfolioPositionHoldingSummary;
  transaction: PortfolioTransactionSummary;
}): PortfolioPositionHoldingSummary {
  if (!isPositionHoldingTransactionKind(transaction.kind)) {
    return mode === 'apply'
      ? { ...position, hasLinkedHistory: true }
      : position;
  }

  const capabilities = getPortfolioPositionCapabilities(
    accountKind,
    position.assetType,
  );

  return {
    ...position,
    hasHoldingHistory: true,
    hasLinkedHistory: true,
    latestHoldingTransactionAt:
      mode === 'apply'
        ? getLatestDate(
            position.latestHoldingTransactionAt ?? null,
            transaction.executedAt,
          )
        : (position.latestHoldingTransactionAt ?? null),
    holdingValue:
      capabilities.holdingMetric === 'AMOUNT'
        ? applyAmountHoldingTransaction(
            position.holdingValue,
            transaction,
            mode,
          )
        : applyQuantityHoldingTransaction(
            position.holdingValue,
            transaction,
            mode,
          ),
  };
}

function getLatestDate(left: Date | null | undefined, right: Date) {
  return !left || right > left ? right : left;
}

function applyAmountHoldingTransaction(
  previousValue: string,
  transaction: PortfolioTransactionSummary,
  mode: 'apply' | 'revert',
) {
  return shouldSubtractTransactionHolding(transaction.kind, mode)
    ? subtractMoneyAmounts(previousValue, transaction.amount)
    : addMoneyAmounts(previousValue, transaction.amount);
}

function applyQuantityHoldingTransaction(
  previousValue: string,
  transaction: PortfolioTransactionSummary,
  mode: 'apply' | 'revert',
) {
  if (!transaction.quantity) {
    return previousValue;
  }

  return shouldSubtractTransactionHolding(transaction.kind, mode)
    ? subtractScaledDecimals(previousValue, transaction.quantity, 8)
    : addScaledDecimals(previousValue, transaction.quantity, 8);
}

function shouldSubtractTransactionHolding(
  kind: PortfolioTransactionKind,
  mode: 'apply' | 'revert',
) {
  const decreasingTransaction = isPositionDecreasingTransactionKind(kind);

  return mode === 'apply' ? decreasingTransaction : !decreasingTransaction;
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

function isPositionIncreasingTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn
  );
}
