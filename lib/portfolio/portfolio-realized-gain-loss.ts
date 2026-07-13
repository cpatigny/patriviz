/**
 * @fileoverview Pure realized gain/loss calculations for portfolio sells and
 * outbound arbitrages.
 */

import {
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { getPortfolioPositionCapabilities } from './portfolio-position-capabilities';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from './tax/shared/portfolio-tax-money';

const AMOUNT_ONLY_VALUATION_TOLERANCE_CENTS = 1;

export type PortfolioRealizedGainLossStatus =
  | 'complete'
  | 'not_computable'
  | 'partial';

/**
 * Realized gain/loss summary for sells and outbound arbitrages.
 */
export type PortfolioRealizedGainLossSummary = {
  amount: string | null;
  directFeesTotal: string | null;
  excludedCount: number;
  removedCostBasisTotal: string | null;
  salesProceedsTotal: string | null;
  status: PortfolioRealizedGainLossStatus;
  transactionCount: number;
};

type PositionLedgerState = {
  costBasisCents: number;
  invalid: boolean;
  lastMovementDayKey: string | null;
  quantity: bigint | null;
  tradeInputMode: (typeof PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES)[keyof typeof PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES];
};

type RealizedGainLossTotals = {
  directFeesCents: number;
  excludedCount: number;
  removedCostBasisCents: number;
  salesProceedsCents: number;
  transactionCount: number;
};

/**
 * Calculates realized gain/loss from sell-like transactions.
 *
 * @param accountKind Account kind controlling quantity or amount tracking.
 * @param positions Position metadata used to resolve tracking semantics.
 * @param transactions Account transaction ledger.
 * @param valuationSnapshots Position valuation snapshots for amount-only exits.
 * @returns Realized summary, or null when no sell-like transaction exists.
 */
export function calculatePortfolioRealizedGainLoss({
  accountKind,
  positions,
  transactions,
  valuationSnapshots = [],
}: {
  accountKind: PortfolioAccountKind;
  positions: readonly Pick<PortfolioPositionSummary, 'assetType' | 'id'>[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots?: readonly PortfolioValuationSnapshotSummary[];
}): PortfolioRealizedGainLossSummary | null {
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const valuationSnapshotsByPositionId =
    groupValuationSnapshotsByPositionId(valuationSnapshots);
  const statesByPositionId = new Map<string, PositionLedgerState>();
  const totals: RealizedGainLossTotals = {
    directFeesCents: 0,
    excludedCount: 0,
    removedCostBasisCents: 0,
    salesProceedsCents: 0,
    transactionCount: 0,
  };

  for (const transaction of [...transactions].sort(compareTransactions)) {
    if (!transaction.portfolioPositionId) {
      continue;
    }

    const position = positionsById.get(transaction.portfolioPositionId);

    if (!position || !isRealizedLedgerTransactionKind(transaction.kind)) {
      continue;
    }

    const state = getPositionLedgerState(
      statesByPositionId,
      transaction.portfolioPositionId,
      accountKind,
      position.assetType,
    );

    if (isPositionIncreasingTransactionKind(transaction.kind)) {
      applyIncreasingTransaction(state, transaction);
      continue;
    }

    applyDecreasingTransaction({
      state,
      totals,
      transaction,
      valuationSnapshots:
        valuationSnapshotsByPositionId.get(transaction.portfolioPositionId) ??
        [],
    });
  }

  if (totals.transactionCount === 0 && totals.excludedCount === 0) {
    return null;
  }

  const status = getRealizedGainLossStatus(totals);

  if (status === 'not_computable') {
    return {
      amount: null,
      directFeesTotal: null,
      excludedCount: totals.excludedCount,
      removedCostBasisTotal: null,
      salesProceedsTotal: null,
      status,
      transactionCount: totals.transactionCount,
    };
  }

  return {
    amount: centsToMoneyAmount(
      totals.salesProceedsCents - totals.removedCostBasisCents,
    ),
    directFeesTotal: centsToMoneyAmount(totals.directFeesCents),
    excludedCount: totals.excludedCount,
    removedCostBasisTotal: centsToMoneyAmount(totals.removedCostBasisCents),
    salesProceedsTotal: centsToMoneyAmount(totals.salesProceedsCents),
    status,
    transactionCount: totals.transactionCount,
  };
}

/**
 * Derives display/calculation status from realized transaction counters.
 *
 * @param input Count of computable and excluded realized transactions.
 * @returns Realized gain/loss status.
 */
export function getRealizedGainLossStatus(input: {
  excludedCount: number;
  transactionCount: number;
}): PortfolioRealizedGainLossStatus {
  if (input.transactionCount > 0 && input.excludedCount === 0) {
    return 'complete';
  }

  if (input.transactionCount > 0 && input.excludedCount > 0) {
    return 'partial';
  }

  return 'not_computable';
}

function getPositionLedgerState(
  statesByPositionId: Map<string, PositionLedgerState>,
  positionId: string,
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionSummary['assetType'],
) {
  const existingState = statesByPositionId.get(positionId);

  if (existingState) {
    return existingState;
  }

  const capabilities = getPortfolioPositionCapabilities(accountKind, assetType);
  const state: PositionLedgerState = {
    costBasisCents: 0,
    invalid: false,
    lastMovementDayKey: null,
    quantity:
      capabilities.tradeInputMode ===
      PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
        ? null
        : BigInt(0),
    tradeInputMode: capabilities.tradeInputMode,
  };

  statesByPositionId.set(positionId, state);

  return state;
}

function applyIncreasingTransaction(
  state: PositionLedgerState,
  transaction: PortfolioTransactionSummary,
) {
  if (state.invalid) {
    return;
  }

  const amountCents = moneyAmountToCents(transaction.amount);

  if (state.quantity === null) {
    state.costBasisCents += amountCents;
    state.lastMovementDayKey = getDayKey(transaction.executedAt);
    return;
  }

  if (!transaction.quantity || amountCents <= 0) {
    state.invalid = true;
    return;
  }

  state.costBasisCents += amountCents;
  state.quantity += scaledDecimalToBigInt(transaction.quantity, 8);
  state.lastMovementDayKey = getDayKey(transaction.executedAt);
}

function applyDecreasingTransaction({
  state,
  totals,
  transaction,
  valuationSnapshots,
}: {
  state: PositionLedgerState;
  totals: RealizedGainLossTotals;
  transaction: PortfolioTransactionSummary;
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
}) {
  if (state.invalid) {
    totals.excludedCount += 1;
    return;
  }

  const result =
    state.quantity === null
      ? calculateAmountOnlyRemovedCostBasis(
          state,
          transaction,
          valuationSnapshots,
        )
      : calculateQuantityRemovedCostBasis(
          state as PositionLedgerState & { quantity: bigint },
          transaction,
        );

  if (!result.ok) {
    state.invalid = true;
    totals.excludedCount += 1;
    return;
  }

  const salesProceedsCents = moneyAmountToCents(transaction.amount);

  totals.directFeesCents += transaction.feeAmount
    ? moneyAmountToCents(transaction.feeAmount)
    : 0;
  totals.removedCostBasisCents += result.removedCostBasisCents;
  totals.salesProceedsCents += salesProceedsCents;
  totals.transactionCount += 1;
  state.costBasisCents = Math.max(
    0,
    state.costBasisCents - result.removedCostBasisCents,
  );
  state.lastMovementDayKey = getDayKey(transaction.executedAt);
}

function calculateQuantityRemovedCostBasis(
  state: PositionLedgerState & { quantity: bigint },
  transaction: PortfolioTransactionSummary,
): { ok: true; removedCostBasisCents: number } | { ok: false } {
  if (!transaction.quantity) {
    return { ok: false };
  }

  const soldQuantity = scaledDecimalToBigInt(transaction.quantity, 8);

  if (state.quantity <= BigInt(0) || soldQuantity > state.quantity) {
    return { ok: false };
  }

  const removedCostBasisCents =
    soldQuantity === state.quantity
      ? state.costBasisCents
      : Number((BigInt(state.costBasisCents) * soldQuantity) / state.quantity);

  state.quantity -= soldQuantity;

  return {
    ok: true,
    removedCostBasisCents,
  };
}

function calculateAmountOnlyRemovedCostBasis(
  state: PositionLedgerState,
  transaction: PortfolioTransactionSummary,
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
): { ok: true; removedCostBasisCents: number } | { ok: false } {
  const valuationBeforeExit = findReliableAmountOnlyValuationBeforeExit(
    transaction,
    valuationSnapshots,
    state.lastMovementDayKey,
  );

  if (!valuationBeforeExit) {
    return { ok: false };
  }

  const exitAmountCents = moneyAmountToCents(transaction.amount);
  const valuationCents = moneyAmountToCents(valuationBeforeExit.value);

  if (
    valuationCents <= 0 ||
    exitAmountCents - valuationCents > AMOUNT_ONLY_VALUATION_TOLERANCE_CENTS
  ) {
    return { ok: false };
  }

  const ratioNumerator = Math.min(exitAmountCents, valuationCents);
  const removedCostBasisCents =
    valuationCents === 0
      ? 0
      : Math.min(
          state.costBasisCents,
          Math.round((state.costBasisCents * ratioNumerator) / valuationCents),
        );

  return {
    ok: true,
    removedCostBasisCents,
  };
}

function findReliableAmountOnlyValuationBeforeExit(
  transaction: PortfolioTransactionSummary,
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  lastMovementDayKey: string | null,
) {
  const transactionDayKey = getDayKey(transaction.executedAt);

  return [...valuationSnapshots]
    .filter((snapshot) => {
      const snapshotDayKey = getDayKey(snapshot.valuedAt);

      return (
        snapshotDayKey < transactionDayKey &&
        (!lastMovementDayKey || snapshotDayKey >= lastMovementDayKey)
      );
    })
    .sort(compareSnapshotsDescending)[0];
}

function groupValuationSnapshotsByPositionId(
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const grouped = new Map<string, PortfolioValuationSnapshotSummary[]>();

  for (const snapshot of valuationSnapshots) {
    const snapshots = grouped.get(snapshot.portfolioPositionId) ?? [];

    snapshots.push(snapshot);
    grouped.set(snapshot.portfolioPositionId, snapshots);
  }

  return grouped;
}

function isRealizedLedgerTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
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

function scaledDecimalToBigInt(value: string, scale: number) {
  const [integerPart = '0', decimalPart = ''] = value.split('.');
  const normalizedDecimalPart = decimalPart.padEnd(scale, '0').slice(0, scale);

  return (
    BigInt(integerPart) * BigInt(10) ** BigInt(scale) +
    BigInt(normalizedDecimalPart || '0')
  );
}

function compareTransactions(
  left: PortfolioTransactionSummary,
  right: PortfolioTransactionSummary,
) {
  return (
    left.executedAt.getTime() - right.executedAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function compareSnapshotsDescending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return (
    right.valuedAt.getTime() - left.valuedAt.getTime() ||
    right.createdAt.getTime() - left.createdAt.getTime() ||
    right.id.localeCompare(left.id)
  );
}

function getDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}
