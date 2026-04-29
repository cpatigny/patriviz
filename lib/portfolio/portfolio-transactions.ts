/**
 * @fileoverview Pure portfolio-transaction service helpers and cash
 * derivation.
 */

import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_DIRECTIONS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

export const CREATE_PORTFOLIO_TRANSACTION_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  invalidAmount: 'INVALID_AMOUNT',
  invalidExecutedAt: 'INVALID_EXECUTED_AT',
  invalidKind: 'INVALID_KIND',
} as const;

export type CreatePortfolioTransactionErrorCode =
  (typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS];

export type CreatePortfolioTransactionInput = {
  accountId: string;
  amount?: string | null | undefined;
  description?: string | null | undefined;
  executedAt?: string | null | undefined;
  kind?: string | null | undefined;
  profileId: string;
};

export type PersistPortfolioTransactionInput = {
  amount: string;
  currency: string;
  description: string | null;
  executedAt: Date;
  kind: PortfolioTransactionKind;
  portfolioAccountId: string;
};

export type PersistPortfolioTransaction = (
  input: PersistPortfolioTransactionInput,
) => Promise<PortfolioTransactionSummary>;

export type FindAccessiblePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string } | null>;

export type CreatePortfolioTransactionResult =
  | { ok: true; transaction: PortfolioTransactionSummary }
  | { code: CreatePortfolioTransactionErrorCode; ok: false };

/**
 * Creates one normalized account transaction for a profile-owned account.
 */
export async function createPortfolioTransaction(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  persistPortfolioTransaction: PersistPortfolioTransaction,
  input: CreatePortfolioTransactionInput,
): Promise<CreatePortfolioTransactionResult> {
  if (!isPortfolioTransactionKind(input.kind)) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    };
  }

  const normalizedAmount = normalizeMoneyAmount(input.amount);

  if (!normalizedAmount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    };
  }

  const normalizedExecutedAt = normalizeDateOnly(input.executedAt);

  if (!normalizedExecutedAt) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt,
    };
  }

  const accessibleAccount = await findAccessiblePortfolioAccount(
    input.profileId,
    input.accountId,
  );

  if (!accessibleAccount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound,
    };
  }

  const transaction = await persistPortfolioTransaction({
    portfolioAccountId: accessibleAccount.id,
    kind: input.kind,
    amount: normalizedAmount,
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
    description: normalizeOptionalText(input.description),
    executedAt: normalizedExecutedAt,
  });

  return {
    ok: true,
    transaction,
  };
}

/**
 * Derives the current cash balance of one account from its transaction ledger.
 */
export function calculatePortfolioAccountCashBalance(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
) {
  const balanceInMinorUnits = transactions.reduce((total, transaction) => {
    const amountInMinorUnits = moneyAmountToMinorUnits(transaction.amount);
    const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

    return direction === 'credit'
      ? total + amountInMinorUnits
      : total - amountInMinorUnits;
  }, 0);

  return minorUnitsToMoneyAmount(balanceInMinorUnits);
}

function isPortfolioTransactionKind(
  value?: string | null,
): value is PortfolioTransactionKind {
  return Object.values(PORTFOLIO_TRANSACTION_KINDS).includes(
    value as PortfolioTransactionKind,
  );
}

function normalizeOptionalText(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  return normalizedValue ? normalizedValue : null;
}

function normalizeMoneyAmount(value?: string | null) {
  const normalizedValue = value?.trim().replace(',', '.') ?? '';

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedValue)) {
    return null;
  }

  const [integerPart, decimalPart = ''] = normalizedValue.split('.');

  if (Number(integerPart) === 0 && Number(decimalPart) === 0) {
    return null;
  }

  return `${integerPart}.${decimalPart.padEnd(2, '0')}`;
}

function normalizeDateOnly(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    return null;
  }

  const normalizedDate = new Date(`${normalizedValue}T00:00:00.000Z`);

  return Number.isNaN(normalizedDate.getTime()) ? null : normalizedDate;
}

function moneyAmountToMinorUnits(value: string) {
  return Math.round(Number(value) * 100);
}

function minorUnitsToMoneyAmount(value: number) {
  const sign = value < 0 ? '-' : '';
  const absoluteValue = Math.abs(value);
  const integerPart = Math.floor(absoluteValue / 100);
  const decimalPart = absoluteValue % 100;

  return `${sign}${integerPart}.${decimalPart.toString().padStart(2, '0')}`;
}
