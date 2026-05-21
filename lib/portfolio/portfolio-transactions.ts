import { randomUUID } from 'node:crypto';

/**
 * @fileoverview Pure portfolio-transaction service helpers plus account and
 * position state derivation.
 */

import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionAssetType,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';
import { parseDateOnlyToUtcDate } from '@/lib/validation/date-only';
import {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioIncomeAndFees,
  calculatePortfolioNetCashContributions,
  calculatePortfolioPositionHoldings,
} from './portfolio-ledger';
import {
  decimalStringToScaledBigInt,
  minorUnitsToMoneyAmount,
  moneyAmountToMinorUnits,
  roundScaledBigInt,
} from './money';
import {
  getDefaultPortfolioAccountTradeInputMode,
  getPortfolioPositionCapabilities,
} from './portfolio-position-capabilities';
import { isPortfolioPositionTransactionKindAllowedForAssetType } from './portfolio-position-transaction-rules';
import {
  isPortfolioArbitrageAllowedForAccountKind,
  isPortfolioTransactionKindAllowedForAccountKind,
} from './portfolio-transaction-kind-policy';
export type { PortfolioIncomeAndFeesSummary } from './portfolio-ledger';

export const CREATE_PORTFOLIO_TRANSACTION_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  invalidAmount: 'INVALID_AMOUNT',
  invalidExecutedAt: 'INVALID_EXECUTED_AT',
  invalidFeeAmount: 'INVALID_FEE_AMOUNT',
  invalidKind: 'INVALID_KIND',
  invalidPositionId: 'INVALID_POSITION_ID',
  invalidQuantity: 'INVALID_QUANTITY',
  invalidUnitPrice: 'INVALID_UNIT_PRICE',
  duplicatePositionOpening: 'DUPLICATE_POSITION_OPENING',
  positionOpeningAfterHistory: 'POSITION_OPENING_AFTER_HISTORY',
  sellExceedsHolding: 'SELL_EXCEEDS_HOLDING',
  positionNotFound: 'POSITION_NOT_FOUND',
  transactionNotFound: 'TRANSACTION_NOT_FOUND',
} as const;

export type CreatePortfolioTransactionErrorCode =
  (typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS];

export type CreatePortfolioTransactionInput = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  amount?: string | null | undefined;
  description?: string | null | undefined;
  executedAt?: string | null | undefined;
  feeAmount?: string | null | undefined;
  kind?: string | null | undefined;
  positionId?: string | null | undefined;
  positionAssetType?: PortfolioPositionAssetType | null | undefined;
  profileId: string;
  quantity?: string | null | undefined;
  unitPrice?: string | null | undefined;
};

export type PersistPortfolioTransactionInput = {
  amount: string;
  assetIsin: string | null;
  assetLabel: string | null;
  assetSymbol: string | null;
  assetType: PortfolioPositionAssetType | null;
  currency: string;
  description: string | null;
  executedAt: Date;
  feeAmount: string | null;
  kind: PortfolioTransactionKind;
  portfolioAccountId: string;
  portfolioPositionId: string | null;
  profileId: string;
  quantity: string | null;
  transactionGroupId?: string | null;
  unitPrice: string | null;
};

/**
 * Expected persistence-level failures that can still happen after the first
 * service validation pass, typically because another ledger write committed
 * before this write acquired the database lock.
 */
export class PortfolioTransactionPersistenceError extends Error {
  code: CreatePortfolioTransactionErrorCode;

  constructor(code: CreatePortfolioTransactionErrorCode) {
    super(code);
    this.name = 'PortfolioTransactionPersistenceError';
    this.code = code;
  }
}

export type PersistPortfolioTransaction = (
  input: PersistPortfolioTransactionInput,
) => Promise<PortfolioTransactionSummary>;

export type PersistPortfolioArbitrage = (
  input: PersistPortfolioArbitrageInput,
) => Promise<
  readonly [PortfolioTransactionSummary, PortfolioTransactionSummary]
>;

export type UpdatePortfolioTransactionInput =
  CreatePortfolioTransactionInput & {
    transactionId: string;
  };

type PositionTradeTransactionKind =
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['buy']
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['sell']
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['arbitrageIn']
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['arbitrageOut'];

export type PersistUpdatedPortfolioTransaction = (
  transactionId: string,
  input: PersistPortfolioTransactionInput,
) => Promise<PortfolioTransactionSummary | null>;

export type FindAccessiblePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string; kind: PortfolioAccountKind } | null>;

export type FindAccessiblePortfolioPosition = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{
  assetType: PortfolioPositionAssetType;
  id: string;
  isin: string | null;
  label: string | null;
  symbol: string | null;
} | null>;

export type ListAccessiblePortfolioTransactions = (
  profileId: string,
  accountId: string,
) => Promise<PortfolioTransactionSummary[]>;

export type CreatePortfolioTransactionResult =
  | { ok: true; transaction: PortfolioTransactionSummary }
  | { code: CreatePortfolioTransactionErrorCode; ok: false };

export type CreatePortfolioArbitrageInput = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  amount?: string | null | undefined;
  description?: string | null | undefined;
  executedAt?: string | null | undefined;
  feeAmount?: string | null | undefined;
  profileId: string;
  sourcePositionId?: string | null | undefined;
  targetPositionId?: string | null | undefined;
};

export type PersistPortfolioArbitrageInput = {
  source: PersistPortfolioTransactionInput;
  target: PersistPortfolioTransactionInput;
};

export type CreatePortfolioArbitrageResult =
  | {
      ok: true;
      transactions: readonly [
        PortfolioTransactionSummary,
        PortfolioTransactionSummary,
      ];
    }
  | { code: CreatePortfolioTransactionErrorCode; ok: false };

export {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioIncomeAndFees,
  calculatePortfolioNetCashContributions,
  calculatePortfolioPositionHoldings,
};

type NormalizedTransactionPayload = {
  amount: string;
  feeAmount: string | null;
  positionId: string | null;
  quantity: string | null;
  unitPrice: string | null;
};

type NormalizedArbitragePayload = {
  amount: string;
  description: string | null;
  executedAt: Date;
  feeAmount: string | null;
  sourcePositionId: string;
  targetAmount: string;
  targetPositionId: string;
};

/**
 * Creates one normalized account transaction for a profile-owned account.
 */
export async function createPortfolioTransaction(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  persistPortfolioTransaction: PersistPortfolioTransaction,
  input: CreatePortfolioTransactionInput,
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions,
): Promise<CreatePortfolioTransactionResult> {
  const resolvedInput = await resolvePortfolioTransactionPersistenceInput(
    findAccessiblePortfolioAccount,
    findAccessiblePortfolioPosition,
    listAccessiblePortfolioTransactions,
    input,
  );

  if (!resolvedInput.ok) {
    return resolvedInput;
  }

  try {
    const transaction = await persistPortfolioTransaction(
      resolvedInput.payload,
    );

    return {
      ok: true,
      transaction,
    };
  } catch (error) {
    return mapPortfolioTransactionPersistenceError(error);
  }
}

/**
 * Updates one normalized account transaction for a profile-owned account.
 */
export async function updatePortfolioTransaction(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  persistUpdatedPortfolioTransaction: PersistUpdatedPortfolioTransaction,
  input: UpdatePortfolioTransactionInput,
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions,
): Promise<CreatePortfolioTransactionResult> {
  const resolvedInput = await resolvePortfolioTransactionPersistenceInput(
    findAccessiblePortfolioAccount,
    findAccessiblePortfolioPosition,
    listAccessiblePortfolioTransactions,
    input,
  );

  if (!resolvedInput.ok) {
    return resolvedInput;
  }

  try {
    const transaction = await persistUpdatedPortfolioTransaction(
      input.transactionId,
      resolvedInput.payload,
    );

    if (!transaction) {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.transactionNotFound,
      };
    }

    return {
      ok: true,
      transaction,
    };
  } catch (error) {
    return mapPortfolioTransactionPersistenceError(error);
  }
}

/**
 * Creates one support-to-support arbitrage as two ledger rows in one
 * persistence transaction.
 */
export async function createPortfolioArbitrage(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  persistPortfolioArbitrage: PersistPortfolioArbitrage,
  input: CreatePortfolioArbitrageInput,
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions,
): Promise<CreatePortfolioArbitrageResult> {
  const resolvedInput = await resolvePortfolioArbitragePersistenceInput(
    findAccessiblePortfolioAccount,
    findAccessiblePortfolioPosition,
    listAccessiblePortfolioTransactions,
    input,
  );

  if (!resolvedInput.ok) {
    return resolvedInput;
  }

  try {
    const transactions = await persistPortfolioArbitrage(resolvedInput.payload);

    return {
      ok: true,
      transactions,
    };
  } catch (error) {
    return mapPortfolioTransactionPersistenceError(error);
  }
}

async function resolvePortfolioArbitragePersistenceInput(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions,
  input: CreatePortfolioArbitrageInput,
): Promise<
  | { ok: true; payload: PersistPortfolioArbitrageInput }
  | { code: CreatePortfolioTransactionErrorCode; ok: false }
> {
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

  if (!isPortfolioArbitrageAllowedForAccountKind(accessibleAccount.kind)) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    };
  }

  const normalizedInput = normalizePortfolioArbitrageInput(input);

  if (!normalizedInput.ok) {
    return normalizedInput;
  }

  const sourcePosition = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    normalizedInput.payload.sourcePositionId,
  );
  const targetPosition = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    normalizedInput.payload.targetPositionId,
  );

  if (!sourcePosition || !targetPosition) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound,
    };
  }

  const commonInput = {
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
    description: normalizedInput.payload.description,
    executedAt: normalizedInput.payload.executedAt,
    portfolioAccountId: accessibleAccount.id,
    profileId: input.profileId,
    quantity: null,
    transactionGroupId: randomUUID(),
    unitPrice: null,
  };
  const sourcePayload: PersistPortfolioTransactionInput = {
    ...commonInput,
    amount: normalizedInput.payload.amount,
    assetIsin: sourcePosition.isin,
    assetLabel: sourcePosition.label,
    assetSymbol: sourcePosition.symbol,
    assetType: sourcePosition.assetType,
    feeAmount: normalizedInput.payload.feeAmount,
    kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
    portfolioPositionId: sourcePosition.id,
  };
  const targetPayload: PersistPortfolioTransactionInput = {
    ...commonInput,
    amount: normalizedInput.payload.targetAmount,
    assetIsin: targetPosition.isin,
    assetLabel: targetPosition.label,
    assetSymbol: targetPosition.symbol,
    assetType: targetPosition.assetType,
    feeAmount: null,
    kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
    portfolioPositionId: targetPosition.id,
  };
  const transactions = await listAccessiblePortfolioTransactions(
    input.profileId,
    accessibleAccount.id,
  );
  const holdingCheck = validatePersistedSellDoesNotExceedHolding(
    sourcePayload,
    accessibleAccount.kind,
    transactions,
  );

  if (!holdingCheck.ok) {
    return holdingCheck;
  }

  const ledgerCheck = validatePortfolioTransactionLedgerNeverNegative(
    accessibleAccount.kind,
    [
      ...transactions,
      createPortfolioTransactionSummaryFromInput(sourcePayload),
      createPortfolioTransactionSummaryFromInput(targetPayload),
    ],
  );

  if (!ledgerCheck.ok) {
    return ledgerCheck;
  }

  return {
    ok: true,
    payload: {
      source: sourcePayload,
      target: targetPayload,
    },
  };
}

function normalizePortfolioArbitrageInput(
  input: CreatePortfolioArbitrageInput,
):
  | { ok: true; payload: NormalizedArbitragePayload }
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const positionIds = normalizePortfolioArbitragePositionIds(input);

  if (!positionIds.ok) {
    return positionIds;
  }

  const amounts = normalizePortfolioArbitrageAmounts(input);

  if (!amounts.ok) {
    return amounts;
  }

  const executedAt = normalizeDateOnly(input.executedAt);

  if (!executedAt) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt,
    };
  }

  return {
    ok: true,
    payload: {
      ...positionIds.payload,
      ...amounts.payload,
      description: normalizeOptionalText(input.description),
      executedAt,
    },
  };
}

function normalizePortfolioArbitragePositionIds(
  input: CreatePortfolioArbitrageInput,
):
  | {
      ok: true;
      payload: Pick<
        NormalizedArbitragePayload,
        'sourcePositionId' | 'targetPositionId'
      >;
    }
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const sourcePositionId = normalizeRequiredText(input.sourcePositionId);
  const targetPositionId = normalizeRequiredText(input.targetPositionId);

  if (
    !sourcePositionId ||
    !targetPositionId ||
    sourcePositionId === targetPositionId
  ) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId,
    };
  }

  return {
    ok: true,
    payload: {
      sourcePositionId,
      targetPositionId,
    },
  };
}

function normalizePortfolioArbitrageAmounts(
  input: CreatePortfolioArbitrageInput,
):
  | {
      ok: true;
      payload: Pick<
        NormalizedArbitragePayload,
        'amount' | 'feeAmount' | 'targetAmount'
      >;
    }
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const amount = normalizeMoneyAmount(input.amount);

  if (!amount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    };
  }

  const feeAmount = normalizeOptionalFeeAmount(input.feeAmount);
  const targetAmount =
    feeAmount === undefined
      ? null
      : calculateArbitrageTargetAmount(amount, feeAmount);

  if (feeAmount === undefined || !targetAmount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    };
  }

  return {
    ok: true,
    payload: {
      amount,
      feeAmount,
      targetAmount,
    },
  };
}

/**
 * Resolves one validated transaction form input into the persistence payload
 * expected by the repository layer.
 */
async function resolvePortfolioTransactionPersistenceInput(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions,
  input: CreatePortfolioTransactionInput,
): Promise<
  | { ok: true; payload: PersistPortfolioTransactionInput }
  | { code: CreatePortfolioTransactionErrorCode; ok: false }
> {
  const positionAssetType =
    input.positionAssetType ??
    (await resolveSubmittedPositionAssetTypeForCapabilities(
      findAccessiblePortfolioPosition,
      input,
    ));
  const normalizedInput = normalizePortfolioTransactionInput({
    ...input,
    positionAssetType,
  });

  if (!normalizedInput.ok) {
    return normalizedInput;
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

  const linkedPosition = await resolveLinkedPortfolioPosition(
    findAccessiblePortfolioPosition,
    input.profileId,
    input.accountId,
    normalizedInput.positionId,
  );

  if (normalizedInput.positionId && !linkedPosition) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound,
    };
  }

  if (
    linkedPosition &&
    !isPortfolioPositionTransactionKindAllowedForAssetType(
      linkedPosition.assetType,
      normalizedInput.kind,
    )
  ) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    };
  }

  const payload = buildPersistPortfolioTransactionInput(
    accessibleAccount.id,
    input.profileId,
    accessibleAccount.kind,
    normalizedInput.kind,
    input.description,
    normalizedInput,
    linkedPosition,
  );
  const transactions = await listAccessiblePortfolioTransactions(
    input.profileId,
    input.accountId,
  );
  const positionOpeningCheck = validatePersistedPositionOpeningIsFirstAndUnique(
    payload,
    transactions,
    getIgnoredTransactionId(input),
  );

  if (!positionOpeningCheck.ok) {
    return positionOpeningCheck;
  }

  const sellHoldingCheck = validatePersistedSellDoesNotExceedHolding(
    payload,
    accessibleAccount.kind,
    transactions,
    getIgnoredTransactionId(input),
  );

  if (!sellHoldingCheck.ok) {
    return sellHoldingCheck;
  }

  return {
    ok: true,
    payload,
  };
}

async function resolveSubmittedPositionAssetTypeForCapabilities(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  input: CreatePortfolioTransactionInput,
) {
  const positionId = normalizeRequiredText(input.positionId);

  if (!positionId || !isPortfolioTransactionKind(input.kind)) {
    return null;
  }

  const position = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    positionId,
  );

  return position?.assetType ?? null;
}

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

function getProposedPortfolioTransactionLedger(
  input: PersistPortfolioTransactionInput,
  transactions: readonly PortfolioTransactionSummary[],
  ignoredTransactionId: string | null,
) {
  if (!ignoredTransactionId) {
    return [...transactions, createPortfolioTransactionSummaryFromInput(input)];
  }

  return transactions.map((transaction) =>
    transaction.id === ignoredTransactionId
      ? createPortfolioTransactionSummaryFromInput(
          input,
          ignoredTransactionId,
          {
            createdAt: transaction.createdAt,
            updatedAt: transaction.updatedAt,
          },
        )
      : transaction,
  );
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

function mapPortfolioTransactionPersistenceError(error: unknown) {
  if (error instanceof PortfolioTransactionPersistenceError) {
    return {
      ok: false as const,
      code: error.code,
    };
  }

  throw error;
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

function getIgnoredTransactionId(input: CreatePortfolioTransactionInput) {
  return 'transactionId' in input && typeof input.transactionId === 'string'
    ? input.transactionId
    : null;
}

function comparePortfolioTransactionsChronologically(
  left: PortfolioTransactionSummary,
  right: PortfolioTransactionSummary,
) {
  return (
    left.executedAt.getTime() - right.executedAt.getTime() ||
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

/**
 * Validates and normalizes the raw transaction input before any ownership
 * lookup or persistence happens.
 */
function normalizePortfolioTransactionInput(
  input: CreatePortfolioTransactionInput,
):
  | ({
      executedAt: Date;
      kind: PortfolioTransactionKind;
    } & { ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  if (!isPortfolioTransactionKind(input.kind)) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    };
  }

  if (!isAccountKindCompatibleTransaction(input.accountKind, input.kind)) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    };
  }

  const normalizedExecutedAt = normalizeDateOnly(input.executedAt);

  if (!normalizedExecutedAt) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt,
    };
  }

  const normalizedPayload = normalizePortfolioTransactionPayload(input);

  if (!normalizedPayload.ok) {
    return normalizedPayload;
  }

  return {
    ...normalizedPayload,
    executedAt: normalizedExecutedAt,
    kind: input.kind,
  };
}

/**
 * Rejects transaction kinds that are not compatible with the target account
 * model.
 */
function isAccountKindCompatibleTransaction(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
) {
  return isPortfolioTransactionKindAllowedForAccountKind(accountKind, kind);
}

/**
 * Resolves the linked position only when the normalized payload actually needs
 * one.
 */
async function resolveLinkedPortfolioPosition(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  profileId: string,
  accountId: string,
  positionId: string | null,
) {
  if (!positionId) {
    return null;
  }

  return findAccessiblePortfolioPosition(profileId, accountId, positionId);
}

/**
 * Converts one normalized transaction payload into the persistence contract
 * expected by the repository layer.
 */
function buildPersistPortfolioTransactionInput(
  portfolioAccountId: string,
  profileId: string,
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
  description: string | null | undefined,
  normalizedInput: NormalizedTransactionPayload & {
    executedAt: Date;
  },
  linkedPosition: Awaited<ReturnType<FindAccessiblePortfolioPosition>>,
): PersistPortfolioTransactionInput {
  const positionMetadata = getPersistPositionMetadata(linkedPosition);
  const tradeFields = getPersistTradeFields(
    accountKind,
    positionMetadata.assetType,
    normalizedInput,
  );

  return {
    portfolioAccountId,
    portfolioPositionId: positionMetadata.id,
    kind,
    amount: normalizedInput.amount,
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
    description: normalizeOptionalText(description),
    executedAt: normalizedInput.executedAt,
    assetType: positionMetadata.assetType,
    assetLabel: positionMetadata.label,
    assetSymbol: positionMetadata.symbol,
    assetIsin: positionMetadata.isin,
    profileId,
    quantity: tradeFields.quantity,
    unitPrice: tradeFields.unitPrice,
    feeAmount: normalizedInput.feeAmount,
  };
}

function getPersistPositionMetadata(
  linkedPosition: Awaited<ReturnType<FindAccessiblePortfolioPosition>>,
) {
  return {
    assetType: linkedPosition?.assetType ?? null,
    id: linkedPosition?.id ?? null,
    isin: linkedPosition?.isin ?? null,
    label: linkedPosition?.label ?? null,
    symbol: linkedPosition?.symbol ?? null,
  };
}

/**
 * Drops quantity and unit price for amount-only account kinds such as
 * assurance-vie.
 */
function getPersistTradeFields(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionAssetType | null,
  normalizedInput: NormalizedTransactionPayload,
) {
  return getPortfolioPositionTradeInputMode(accountKind, assetType) ===
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
    ? { quantity: null, unitPrice: null }
    : {
        quantity: normalizedInput.quantity,
        unitPrice: normalizedInput.unitPrice,
      };
}

/**
 * Narrows one raw string to a supported transaction kind constant.
 */
function isPortfolioTransactionKind(
  value?: string | null,
): value is PortfolioTransactionKind {
  return Object.values(PORTFOLIO_TRANSACTION_KINDS).includes(
    value as PortfolioTransactionKind,
  );
}

/**
 * Narrows one transaction kind to buy or sell operations.
 */
function isPositionTradeTransactionKind(
  value: PortfolioTransactionKind,
): value is
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['buy']
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['sell']
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['arbitrageIn']
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['arbitrageOut'] {
  return (
    value === PORTFOLIO_TRANSACTION_KINDS.buy ||
    value === PORTFOLIO_TRANSACTION_KINDS.sell ||
    value === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    value === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

/**
 * Narrows one transaction kind to the synthetic opening operation used to seed
 * existing holdings.
 */
function isPositionOpeningTransactionKind(
  value: PortfolioTransactionKind,
): value is (typeof PORTFOLIO_TRANSACTION_KINDS)['positionOpening'] {
  return value === PORTFOLIO_TRANSACTION_KINDS.positionOpening;
}

/**
 * Narrows one transaction kind to amount-based position income such as
 * dividends.
 */
function isPositionLinkedAmountTransactionKind(
  value: PortfolioTransactionKind,
): value is (typeof PORTFOLIO_TRANSACTION_KINDS)['dividend'] {
  return value === PORTFOLIO_TRANSACTION_KINDS.dividend;
}

/**
 * Dispatches the raw payload to the account-kind-specific normalization path
 * required by the selected transaction kind.
 */
function normalizePortfolioTransactionPayload(
  input: CreatePortfolioTransactionInput,
):
  | ({ ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const kind = input.kind as PortfolioTransactionKind;

  if (isPositionOpeningTransactionKind(kind)) {
    return normalizePositionOpeningTransactionPayload(input);
  }

  if (isPositionTradeTransactionKind(kind)) {
    return normalizeTradeTransactionPayload(input);
  }

  if (isPositionLinkedAmountTransactionKind(kind)) {
    return normalizePositionAmountTransactionPayload(input);
  }

  return normalizeAccountAmountTransactionPayload(input);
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

/**
 * Normalizes one account-level money movement that does not target a position.
 */
function normalizeAccountAmountTransactionPayload(
  input: CreatePortfolioTransactionInput,
):
  | ({ ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const normalizedAmount = normalizeMoneyAmount(input.amount);

  if (!normalizedAmount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    };
  }

  return {
    ok: true,
    amount: normalizedAmount,
    feeAmount: null,
    positionId: null,
    quantity: null,
    unitPrice: null,
  };
}

/**
 * Normalizes one amount-based position-linked operation such as a dividend.
 */
function normalizePositionAmountTransactionPayload(
  input: CreatePortfolioTransactionInput,
):
  | ({ ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const normalizedPositionId = normalizeRequiredText(input.positionId);

  if (!normalizedPositionId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId,
    };
  }

  const normalizedAmount = normalizeMoneyAmount(input.amount);

  if (!normalizedAmount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    };
  }

  return {
    ok: true,
    amount: normalizedAmount,
    feeAmount: null,
    positionId: normalizedPositionId,
    quantity: null,
    unitPrice: null,
  };
}

/**
 * Normalizes one opening operation used to seed a position before ongoing
 * ledger tracking begins.
 */
function normalizePositionOpeningTransactionPayload(
  input: CreatePortfolioTransactionInput,
):
  | ({ ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const normalizedPositionId = normalizeRequiredText(input.positionId);

  if (!normalizedPositionId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId,
    };
  }

  const tradeInputMode = getPortfolioPositionTradeInputMode(
    input.accountKind,
    input.positionAssetType ?? null,
  );

  if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly) {
    const normalizedAmount = normalizeMoneyAmount(input.amount);

    if (!normalizedAmount) {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
      };
    }

    return {
      ok: true,
      amount: normalizedAmount,
      feeAmount: null,
      positionId: normalizedPositionId,
      quantity: null,
      unitPrice: null,
    };
  }

  const normalizedQuantity =
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity
      ? normalizeSecurityQuantity(input.quantity)
      : normalizeScaledDecimal(input.quantity, 8);

  if (!normalizedQuantity) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity,
    };
  }

  return {
    ok: true,
    amount: '0.00',
    feeAmount: null,
    positionId: normalizedPositionId,
    quantity: normalizedQuantity,
    unitPrice: null,
  };
}

/**
 * Normalizes one buy or sell payload and derives its resulting account cash
 * impact.
 */
function normalizeTradeTransactionPayload(
  input: CreatePortfolioTransactionInput,
):
  | ({ ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const normalizedPositionId = normalizeRequiredText(input.positionId);

  if (!normalizedPositionId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId,
    };
  }

  const tradeInputMode = getPortfolioPositionTradeInputMode(
    input.accountKind,
    input.positionAssetType ?? null,
  );

  if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly) {
    return normalizeAmountOnlyTradeTransactionPayload(
      input,
      normalizedPositionId,
    );
  }

  return normalizeQuantityTradeTransactionPayload(
    input,
    normalizedPositionId,
    tradeInputMode,
  );
}

function normalizeAmountOnlyTradeTransactionPayload(
  input: CreatePortfolioTransactionInput,
  normalizedPositionId: string,
):
  | ({ ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const normalizedAmount = normalizeMoneyAmount(input.amount);

  if (!normalizedAmount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    };
  }

  const normalizedFeeAmount = normalizeOptionalFeeAmount(input.feeAmount);

  if (normalizedFeeAmount === undefined) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    };
  }

  const tradeAmount = calculateTradeTransactionAmountFromGrossAmount(
    input.kind as PositionTradeTransactionKind,
    normalizedAmount,
    normalizedFeeAmount,
  );

  if (!tradeAmount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    };
  }

  return {
    ok: true,
    amount: tradeAmount,
    feeAmount: normalizedFeeAmount,
    positionId: normalizedPositionId,
    quantity: null,
    unitPrice: null,
  };
}

function normalizeQuantityTradeTransactionPayload(
  input: CreatePortfolioTransactionInput,
  normalizedPositionId: string,
  tradeInputMode: PortfolioAccountTradeInputMode,
):
  | ({ ok: true } & NormalizedTransactionPayload)
  | { code: CreatePortfolioTransactionErrorCode; ok: false } {
  const normalizedQuantity =
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity
      ? normalizeSecurityQuantity(input.quantity)
      : normalizeScaledDecimal(input.quantity, 8);

  if (!normalizedQuantity) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity,
    };
  }

  const normalizedUnitPrice =
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity
      ? normalizeSecurityUnitPrice(input.unitPrice)
      : normalizeScaledDecimal(input.unitPrice, 8);

  if (!normalizedUnitPrice) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidUnitPrice,
    };
  }

  const normalizedFeeAmount = normalizeOptionalFeeAmount(input.feeAmount);

  if (normalizedFeeAmount === undefined) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    };
  }

  const tradeAmount = calculateTradeTransactionAmount(
    input.kind as PositionTradeTransactionKind,
    normalizedQuantity,
    normalizedUnitPrice,
    normalizedFeeAmount,
  );

  if (!tradeAmount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    };
  }

  return {
    ok: true,
    amount: tradeAmount,
    feeAmount: normalizedFeeAmount,
    positionId: normalizedPositionId,
    quantity: normalizedQuantity,
    unitPrice: normalizedUnitPrice,
  };
}

/**
 * Resolves the trade input mode associated with one account kind.
 */
function getPortfolioPositionTradeInputMode(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionAssetType | null,
): PortfolioAccountTradeInputMode {
  return assetType
    ? getPortfolioPositionCapabilities(accountKind, assetType).tradeInputMode
    : getDefaultPortfolioAccountTradeInputMode(accountKind);
}

/**
 * Returns one required trimmed string or `null` when it is missing.
 */
function normalizeRequiredText(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';
  return normalizedValue || null;
}

/**
 * Returns one optional trimmed string or `null` when it is empty.
 */
function normalizeOptionalText(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  return normalizedValue ? normalizedValue : null;
}

/**
 * Validates one strictly positive money amount with two decimal digits at
 * most.
 */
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

/**
 * Validates one strictly positive integer represented as text.
 */
function normalizePositiveInteger(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!/^\d+$/.test(normalizedValue)) {
    return null;
  }

  return Number(normalizedValue) > 0 ? normalizedValue : null;
}

/**
 * Normalizes one security quantity that must remain an integer number of
 * units.
 */
function normalizeSecurityQuantity(value?: string | null) {
  const normalizedValue = normalizePositiveInteger(value);

  return normalizedValue ? normalizeScaledDecimal(normalizedValue, 8) : null;
}

/**
 * Normalizes one unit price for integer-quantity securities.
 */
function normalizeSecurityUnitPrice(value?: string | null) {
  const normalizedValue = normalizeMoneyAmount(value);

  return normalizedValue ? normalizeScaledDecimal(normalizedValue, 8) : null;
}

/**
 * Validates one optional fee amount while preserving the distinction between
 * empty, invalid, and positive values.
 */
function normalizeOptionalFeeAmount(value?: string | null) {
  const normalizedValue = value?.trim().replace(',', '.') ?? '';

  if (!normalizedValue) {
    return null;
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedValue)) {
    return undefined;
  }

  const [integerPart, decimalPart = ''] = normalizedValue.split('.');

  if (Number(integerPart) === 0 && Number(decimalPart) === 0) {
    return null;
  }

  return `${integerPart}.${decimalPart.padEnd(2, '0')}`;
}

/**
 * Normalizes one strictly positive decimal value at the requested scale.
 */
function normalizeScaledDecimal(
  value: string | null | undefined,
  scale: number,
) {
  const normalizedValue = value?.trim().replace(',', '.') ?? '';
  const regex = new RegExp(`^\\d+(?:\\.\\d{1,${scale}})?$`);

  if (!regex.test(normalizedValue)) {
    return null;
  }

  const [integerPart, decimalPart = ''] = normalizedValue.split('.');

  if (Number(integerPart) === 0 && Number(decimalPart) === 0) {
    return null;
  }

  return `${integerPart}.${decimalPart.padEnd(scale, '0')}`;
}

/**
 * Parses one `YYYY-MM-DD` string into a UTC date anchored at midnight.
 */
function normalizeDateOnly(value?: string | null) {
  return parseDateOnlyToUtcDate(value);
}

/**
 * Computes the persisted account impact of one position trade expressed with
 * quantity and unit price.
 */
function calculateTradeTransactionAmount(
  kind: PositionTradeTransactionKind,
  quantity: string,
  unitPrice: string,
  feeAmount: string | null,
) {
  const grossInScale16 =
    scaledDecimalToBigInt(quantity, 8) * scaledDecimalToBigInt(unitPrice, 8);
  const grossInMinorUnits = roundScaledBigInt(grossInScale16, 16, 2);
  const feeInMinorUnits = feeAmount
    ? moneyAmountToMinorUnits(feeAmount)
    : BigInt(0);

  if (isFeeAboveGrossTradeAmount(kind, feeInMinorUnits, grossInMinorUnits)) {
    return null;
  }

  const netMinorUnits = calculateNetTradeMinorUnits(
    kind,
    grossInMinorUnits,
    feeInMinorUnits,
  );

  if (netMinorUnits <= BigInt(0)) {
    return null;
  }

  return minorUnitsToMoneyAmount(netMinorUnits);
}

/**
 * Computes the persisted account impact of one position trade already
 * expressed as a gross amount.
 */
function calculateTradeTransactionAmountFromGrossAmount(
  kind: PositionTradeTransactionKind,
  amount: string,
  feeAmount: string | null,
) {
  const grossInMinorUnits = moneyAmountToMinorUnits(amount);
  const feeInMinorUnits = feeAmount
    ? moneyAmountToMinorUnits(feeAmount)
    : BigInt(0);

  if (isFeeAboveGrossTradeAmount(kind, feeInMinorUnits, grossInMinorUnits)) {
    return null;
  }

  const netMinorUnits = calculateNetTradeMinorUnits(
    kind,
    grossInMinorUnits,
    feeInMinorUnits,
  );

  if (netMinorUnits <= BigInt(0)) {
    return null;
  }

  return minorUnitsToMoneyAmount(netMinorUnits);
}

function isPositionDecreasingTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function calculateNetTradeMinorUnits(
  kind: PositionTradeTransactionKind,
  grossInMinorUnits: bigint,
  feeInMinorUnits: bigint,
) {
  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  ) {
    return grossInMinorUnits;
  }

  return kind === PORTFOLIO_TRANSACTION_KINDS.buy
    ? grossInMinorUnits + feeInMinorUnits
    : grossInMinorUnits - feeInMinorUnits;
}

function isFeeAboveGrossTradeAmount(
  kind: PositionTradeTransactionKind,
  feeInMinorUnits: bigint,
  grossInMinorUnits: bigint,
) {
  if (kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn) {
    return false;
  }

  return feeInMinorUnits > grossInMinorUnits;
}

function calculateArbitrageTargetAmount(
  sourceAmount: string,
  feeAmount: string | null,
) {
  const targetMinorUnits =
    moneyAmountToMinorUnits(sourceAmount) -
    (feeAmount ? moneyAmountToMinorUnits(feeAmount) : BigInt(0));

  return targetMinorUnits > BigInt(0)
    ? minorUnitsToMoneyAmount(targetMinorUnits)
    : null;
}

/**
 * Converts one decimal string into a scaled bigint for exact arithmetic.
 */
function scaledDecimalToBigInt(value: string, scale: number) {
  return decimalStringToScaledBigInt(value, scale);
}
