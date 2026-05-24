/**
 * @fileoverview Pure display helpers for account transactions.
 */

import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_DIRECTIONS,
} from '@/lib/constants/portfolio';
import { getPortfolioTransactionKindDisplayLabel } from '@/lib/portfolio/portfolio-position-transaction-rules';
import type {
  PortfolioAccountKind,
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

export function getTransactionGroupTotal(
  transactions: readonly PortfolioTransactionSummary[],
) {
  return transactions.reduce(
    (total, transaction) => total + getTransactionSignedAmount(transaction),
    0,
  );
}

export function getTransactionSignedAmount(
  transaction: PortfolioTransactionSummary,
) {
  const amount = Number(transaction.amount);
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

  if (direction === 'credit') {
    return amount;
  }

  if (direction === 'debit') {
    return -amount;
  }

  return 0;
}

export function formatSignedTransactionAmount(
  transaction: PortfolioTransactionSummary,
) {
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

  if (direction === 'neutral') {
    return transaction.amount === '0.00'
      ? '—'
      : formatCurrency(transaction.amount, transaction.currency);
  }

  const sign = direction === 'credit' ? '+' : '-';

  return `${sign}${formatCurrency(transaction.amount, transaction.currency)}`;
}

export function getTransactionAmountTone(
  transaction: PortfolioTransactionSummary,
) {
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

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
