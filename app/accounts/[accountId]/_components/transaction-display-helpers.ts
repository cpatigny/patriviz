/**
 * @fileoverview Pure display helpers for account transactions.
 */

import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import { getPortfolioTransactionCashFlowDirection } from '@/lib/portfolio/portfolio-ledger';
import { getPortfolioTransactionKindDisplayLabel } from '@/lib/portfolio/portfolio-position-transaction-rules';
import type {
  PortfolioAccountKind,
  PortfolioCorporateActionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import {
  formatCurrency,
  formatQuantity,
  getMonthKey,
} from './account-detail-formatters';
import { groupAccountDetailItems } from './account-detail-section-primitives';

export function groupTransactionsByMonth(
  transactions: readonly PortfolioTransactionSummary[],
) {
  return groupAccountDetailItems(transactions, (transaction) =>
    getMonthKey(transaction.executedAt),
  );
}

export type PortfolioOperationHistoryItem =
  | { action: PortfolioCorporateActionSummary; type: 'CORPORATE_ACTION' }
  | { transaction: PortfolioTransactionSummary; type: 'TRANSACTION' };

/** Combines transactions and corporate actions into one chronological view. */
export function groupPortfolioOperationsByMonth(
  transactions: readonly PortfolioTransactionSummary[],
  corporateActions: readonly PortfolioCorporateActionSummary[],
) {
  const items: PortfolioOperationHistoryItem[] = [
    ...transactions.map((transaction) => ({
      transaction,
      type: 'TRANSACTION' as const,
    })),
    ...corporateActions.map((action) => ({
      action,
      type: 'CORPORATE_ACTION' as const,
    })),
  ];
  items.sort((left, right) => {
    const dateDifference =
      getPortfolioOperationDate(right).getTime() -
      getPortfolioOperationDate(left).getTime();
    if (dateDifference !== 0) return dateDifference;
    return getPortfolioOperationOrder(left) - getPortfolioOperationOrder(right);
  });
  return groupAccountDetailItems(items, (item) =>
    getMonthKey(getPortfolioOperationDate(item)),
  );
}

export function getPortfolioOperationDate(item: PortfolioOperationHistoryItem) {
  return item.type === 'TRANSACTION'
    ? item.transaction.executedAt
    : item.action.effectiveAt;
}

function getPortfolioOperationOrder(item: PortfolioOperationHistoryItem) {
  return item.type === 'TRANSACTION'
    ? (item.transaction.intradayOrder ?? 0)
    : item.action.intradayOrder;
}

/**
 * Sums transactions with the sign shown in the account history.
 *
 * @param accountKind Account kind that controls product-specific display signs.
 * @param transactions Account transactions to total.
 * @returns Signed monthly total as a number.
 */
export function getTransactionGroupTotal(
  accountKind: PortfolioAccountKind,
  transactions: readonly PortfolioTransactionSummary[],
) {
  return transactions.reduce(
    (total, transaction) =>
      total + getTransactionSignedAmount(accountKind, transaction),
    0,
  );
}

/**
 * Converts one transaction amount to the signed value shown in history.
 *
 * @param accountKind Account kind that controls product-specific display signs.
 * @param transaction Transaction row to evaluate.
 * @returns Signed amount as a number.
 */
export function getTransactionSignedAmount(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  const amount = Number(transaction.amount);
  const direction = getPortfolioTransactionCashFlowDirection(
    accountKind,
    transaction.kind,
  );

  if (direction === 'credit') {
    return amount;
  }

  if (direction === 'debit') {
    return -amount;
  }

  return 0;
}

/**
 * Formats one transaction amount with the sign shown in history.
 *
 * @param accountKind Account kind that controls product-specific display signs.
 * @param transaction Transaction row to format.
 * @returns Formatted signed currency, or an em dash for zero neutral rows.
 */
export function formatSignedTransactionAmount(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  const direction = getPortfolioTransactionCashFlowDirection(
    accountKind,
    transaction.kind,
  );

  if (direction === 'neutral') {
    return transaction.amount === '0.00'
      ? '—'
      : formatCurrency(transaction.amount, transaction.currency);
  }

  const sign = direction === 'credit' ? '+' : '-';

  return `${sign}${formatCurrency(transaction.amount, transaction.currency)}`;
}

/**
 * Returns the text color class matching the history display sign.
 *
 * @param accountKind Account kind that controls product-specific display signs.
 * @param transaction Transaction row to evaluate.
 * @returns Tailwind class for positive, negative, or neutral amounts.
 */
export function getTransactionAmountTone(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  const direction = getPortfolioTransactionCashFlowDirection(
    accountKind,
    transaction.kind,
  );

  if (direction === 'neutral') {
    return 'text-white';
  }

  return direction === 'credit' ? 'text-accent' : 'text-red-300';
}

export type TransactionMetadataItem = {
  label: string;
  value: string;
};

export function getTransactionDetailMetadataItems(
  transaction: PortfolioTransactionSummary,
  { includeNote = true }: { includeNote?: boolean } = {},
) {
  return [
    includeNote
      ? createTransactionMetadataItem('Note', transaction.description?.trim())
      : null,
    createTransactionMetadataItem('Symbole', transaction.assetSymbol),
    getPositionOpeningQuantityMetadataItem(transaction),
    ...getTransactionQuantityAndPriceMetadataItems(transaction),
    getTransactionFeeMetadataItem(transaction),
  ].filter(isTransactionMetadataItem);
}

export function getPositionOpeningQuantityMetadataItem(
  transaction: PortfolioTransactionSummary,
) {
  if (
    transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    !transaction.quantity
  ) {
    return null;
  }

  return createTransactionMetadataItem(
    getTransactionQuantityLabel(transaction),
    formatQuantity(transaction.quantity),
  );
}

export function getTransactionQuantityAndPriceMetadataItems(
  transaction: PortfolioTransactionSummary,
) {
  if (!transaction.quantity || !transaction.unitPrice) {
    return [];
  }

  return [
    createTransactionMetadataItem(
      getTransactionQuantityLabel(transaction),
      formatQuantity(transaction.quantity),
    ),
    createTransactionMetadataItem(
      getTransactionUnitPriceLabel(transaction),
      formatCurrency(transaction.unitPrice, transaction.currency),
    ),
  ];
}

export function getTransactionFeeMetadataItem(
  transaction: PortfolioTransactionSummary,
) {
  return createTransactionMetadataItem(
    'Frais',
    transaction.feeAmount
      ? formatCurrency(transaction.feeAmount, transaction.currency)
      : null,
  );
}

export function getTransactionQuantityLabel(
  transaction: PortfolioTransactionSummary,
) {
  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Parts';
  }

  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return 'Obligations';
  }

  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'Quantité crypto';
  }

  return 'Quantité';
}

export function getTransactionUnitPriceLabel(
  transaction: PortfolioTransactionSummary,
) {
  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Prix par part';
  }

  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return 'Prix par obligation';
  }

  return 'Prix unitaire';
}

export function createTransactionMetadataItem(
  label: string,
  value: string | null | undefined,
): TransactionMetadataItem | null {
  return value ? { label, value } : null;
}

export function isTransactionMetadataItem(
  item: TransactionMetadataItem | null,
): item is TransactionMetadataItem {
  return item !== null;
}

export function getTransactionMobileSummaryLabel(
  transaction: PortfolioTransactionSummary,
) {
  if (transaction.assetLabel) {
    return transaction.assetLabel;
  }

  if (!isPositionValuationTransaction(transaction)) {
    return transaction.description ?? null;
  }

  return null;
}

export function getTransactionMobileSummaryHeading(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  const typeLabel = getTransactionKindLabel(accountKind, transaction);

  if (!transaction.assetLabel) {
    return typeLabel;
  }

  return `${typeLabel} · ${transaction.assetLabel}`;
}

export function getTransactionKindLabel(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  return getPortfolioTransactionKindDisplayLabel(
    transaction.kind,
    transaction.assetType,
    accountKind,
  );
}

export function getArchivedLinkedTransactionLabel(
  accountKind: PortfolioAccountKind,
) {
  return getAccountDetailSubjectCopy(accountKind).archivedLabel;
}

export function isPositionValuationTransaction(
  transaction: PortfolioTransactionSummary,
) {
  return (
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

export function isLinkedToArchivedPosition(
  transaction: PortfolioTransactionSummary,
  activePositionIds: ReadonlySet<string>,
) {
  const positionId = transaction.portfolioPositionId;

  return Boolean(positionId && !activePositionIds.has(positionId));
}
