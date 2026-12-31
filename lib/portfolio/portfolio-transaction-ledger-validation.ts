/**
 * @fileoverview Portfolio transaction ledger invariants.
 */

import {
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  type CreatePortfolioTransactionErrorCode,
} from './portfolio-transaction-errors';
import type { PersistPortfolioTransactionInput } from './portfolio-transactions';
import { getPortfolioPositionTradeInputMode } from './portfolio-transaction-persistence-input';
import { scaledDecimalToBigInt } from './portfolio-ledger';

/**
 * Validates a normalized decreasing transaction against the proposed
 * chronological account ledger.
 *
 * @param input Normalized transaction payload being persisted.
 * @param accountKind Account model that controls holding semantics.
 * @param transactions Current account transaction ledger.
 * @param ignoredTransactionId Existing edited transaction to replace in the
 * proposed ledger.
 * @returns A success marker or the stable sell-exceeds-holding error.
 */
export function validatePersistedSellDoesNotExceedHolding(
  input: PersistPortfolioTransactionInput,
  accountKind: PortfolioAccountKind,
  transactions: readonly PortfolioTransactionSummary[],
  ignoredTransactionId: string | null = null,
): { ok: true } | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  if (
    !isPositionDecreasingTransactionKind(input.kind) ||
    !input.portfolioPositionId
  ) {
    return { ok: true };
  }

  return validatePortfolioTransactionLedgerNeverNegative(
    accountKind,
    getProposedPortfolioTransactionLedger(
      input,
      transactions,
      ignoredTransactionId,
    ),
  );
}

/**
 * Validates that an opening balance remains the single first operation of its
 * linked position.
 *
 * @param input Normalized transaction payload being persisted.
 * @param transactions Current account transaction ledger.
 * @param ignoredTransactionId Existing edited transaction to replace in the
 * proposed ledger.
 * @returns A success marker or the stable opening-balance invariant error.
 */
export function validatePersistedPositionOpeningIsFirstAndUnique(
  input: Pick<
    PersistPortfolioTransactionInput,
    'executedAt' | 'kind' | 'portfolioPositionId'
  >,
  transactions: readonly PortfolioTransactionSummary[],
  ignoredTransactionId: string | null = null,
): { ok: true } | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  if (
    input.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    !input.portfolioPositionId
  ) {
    return { ok: true };
  }

  const relatedTransactions = transactions.filter(
    (transaction) =>
      transaction.id !== ignoredTransactionId &&
      transaction.portfolioPositionId === input.portfolioPositionId,
  );

  if (
    relatedTransactions.some(
      (transaction) =>
        transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    )
  ) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.duplicatePositionOpening,
    };
  }

  if (
    relatedTransactions.some(
      (transaction) =>
        transaction.executedAt.getTime() <= input.executedAt.getTime(),
    )
  ) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionOpeningAfterHistory,
    };
  }

  return { ok: true };
}

/**
 * Validates that a full account ledger never makes any position holding
 * negative at any point in time.
 *
 * @param accountKind Account model that controls holding semantics.
 * @param transactions Proposed account ledger after a create, update, or
 * delete.
 * @returns A success marker or the stable sell-exceeds-holding error.
 */
export function validatePortfolioTransactionLedgerNeverNegative(
  accountKind: PortfolioAccountKind,
  transactions: readonly PortfolioTransactionSummary[],
): { ok: true } | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const holdingsByPositionId = new Map<string, bigint>();
  const orderedTransactions = [...transactions].sort(
    comparePortfolioTransactionsChronologically,
  );

  for (const transaction of orderedTransactions) {
    if (
      !transaction.portfolioPositionId ||
      !isPositionHoldingTransactionKind(transaction.kind)
    ) {
      continue;
    }

    const scale =
      getPortfolioPositionTradeInputMode(accountKind, transaction.assetType) ===
      PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
        ? 2
        : 8;
    const currentHolding =
      holdingsByPositionId.get(transaction.portfolioPositionId) ?? BigInt(0);
    const movement = getPortfolioTransactionHoldingMovement(transaction, scale);

    if (movement === null) {
      continue;
    }

    const nextHolding = currentHolding + movement;

    if (nextHolding < BigInt(0)) {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
      };
    }

    holdingsByPositionId.set(transaction.portfolioPositionId, nextHolding);
  }

  return { ok: true };
}

function getProposedPortfolioTransactionLedger(
  input: PersistPortfolioTransactionInput,
  transactions: readonly PortfolioTransactionSummary[],
  ignoredTransactionId: string | null,
) {
  if (!ignoredTransactionId) {
    // New movements are appended after the day's existing trades and splits.
    return [
      ...transactions,
      {
        ...createPortfolioTransactionSummaryFromInput(input),
        intradayOrder: Number.MAX_SAFE_INTEGER,
      },
    ];
  }

  return transactions.map((transaction) =>
    transaction.id === ignoredTransactionId
      ? {
          ...createPortfolioTransactionSummaryFromInput(
            input,
            ignoredTransactionId,
            {
              createdAt: transaction.createdAt,
              updatedAt: transaction.updatedAt,
            },
          ),
          intradayOrder: transaction.intradayOrder ?? 0,
        }
      : transaction,
  );
}

function createPortfolioTransactionSummaryFromInput(
  input: PersistPortfolioTransactionInput,
  id = '',
  timestamps: { createdAt: Date; updatedAt: Date } = {
    createdAt: new Date(),
    updatedAt: new Date(),
  },
): PortfolioTransactionSummary {
  return {
    id,
    amount: input.amount,
    assetIsin: input.assetIsin,
    assetLabel: input.assetLabel,
    assetSymbol: input.assetSymbol,
    assetType: input.assetType,
    createdAt: timestamps.createdAt,
    currency: input.currency,
    description: input.description,
    executedAt: input.executedAt,
    feeAmount: input.feeAmount,
    kind: input.kind,
    portfolioPositionId: input.portfolioPositionId,
    quantity: input.quantity,
    transactionGroupId: input.transactionGroupId ?? null,
    unitPrice: input.unitPrice,
    updatedAt: timestamps.updatedAt,
  };
}

function comparePortfolioTransactionsChronologically(
  left: PortfolioTransactionSummary,
  right: PortfolioTransactionSummary,
) {
  return (
    left.executedAt.getTime() - right.executedAt.getTime() ||
    (left.intradayOrder ?? 0) - (right.intradayOrder ?? 0) ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function getPortfolioTransactionHoldingMovement(
  transaction: PortfolioTransactionSummary,
  scale: number,
) {
  const rawValue =
    scale === 2 ? transaction.amount : (transaction.quantity ?? null);

  if (!rawValue) {
    return null;
  }

  const value = scaledDecimalToBigInt(rawValue, scale);

  return isPositionDecreasingTransactionKind(transaction.kind) ? -value : value;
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
