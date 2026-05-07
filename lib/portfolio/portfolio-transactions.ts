/**
 * @fileoverview Pure portfolio-transaction service helpers plus account and
 * position state derivation.
 */

import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS,
  PORTFOLIO_ACCOUNT_KIND_TRADE_INPUT_MODES,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_DIRECTIONS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionAssetType,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

export const CREATE_PORTFOLIO_TRANSACTION_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  invalidAmount: 'INVALID_AMOUNT',
  invalidExecutedAt: 'INVALID_EXECUTED_AT',
  invalidFeeAmount: 'INVALID_FEE_AMOUNT',
  invalidKind: 'INVALID_KIND',
  invalidPositionId: 'INVALID_POSITION_ID',
  invalidQuantity: 'INVALID_QUANTITY',
  invalidUnitPrice: 'INVALID_UNIT_PRICE',
  sellExceedsHolding: 'SELL_EXCEEDS_HOLDING',
  positionNotFound: 'POSITION_NOT_FOUND',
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
  quantity: string | null;
  unitPrice: string | null;
};

export type PersistPortfolioTransaction = (
  input: PersistPortfolioTransactionInput,
) => Promise<PortfolioTransactionSummary>;

export type UpdatePortfolioTransactionInput =
  CreatePortfolioTransactionInput & {
    transactionId: string;
  };

export type PersistUpdatedPortfolioTransaction = (
  transactionId: string,
  input: PersistPortfolioTransactionInput,
) => Promise<PortfolioTransactionSummary>;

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
  label: string;
  symbol: string | null;
} | null>;

export type ListAccessiblePortfolioTransactions = (
  profileId: string,
  accountId: string,
) => Promise<PortfolioTransactionSummary[]>;

export type CreatePortfolioTransactionResult =
  | { ok: true; transaction: PortfolioTransactionSummary }
  | { code: CreatePortfolioTransactionErrorCode; ok: false };

/**
 * Income and fee totals derived from transaction history.
 */
export type PortfolioIncomeAndFeesSummary = {
  dividendsTotal: string;
  feesTotal: string;
};

type NormalizedTransactionPayload = {
  amount: string;
  feeAmount: string | null;
  positionId: string | null;
  quantity: string | null;
  unitPrice: string | null;
};

async function listNoPortfolioTransactions() {
  return [];
}

/**
 * Creates one normalized account transaction for a profile-owned account.
 */
export async function createPortfolioTransaction(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  persistPortfolioTransaction: PersistPortfolioTransaction,
  input: CreatePortfolioTransactionInput,
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions = listNoPortfolioTransactions,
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

  const transaction = await persistPortfolioTransaction(resolvedInput.payload);

  return {
    ok: true,
    transaction,
  };
}

/**
 * Updates one normalized account transaction for a profile-owned account.
 */
export async function updatePortfolioTransaction(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  persistUpdatedPortfolioTransaction: PersistUpdatedPortfolioTransaction,
  input: UpdatePortfolioTransactionInput,
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions = listNoPortfolioTransactions,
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

  const transaction = await persistUpdatedPortfolioTransaction(
    input.transactionId,
    resolvedInput.payload,
  );

  return {
    ok: true,
    transaction,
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
  const normalizedInput = normalizePortfolioTransactionInput(input);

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

  const sellHoldingCheck = await validateSellDoesNotExceedHolding(
    listAccessiblePortfolioTransactions,
    input,
    normalizedInput,
    accessibleAccount.kind,
  );

  if (!sellHoldingCheck.ok) {
    return sellHoldingCheck;
  }

  return {
    ok: true,
    payload: buildPersistPortfolioTransactionInput(
      accessibleAccount.id,
      accessibleAccount.kind,
      normalizedInput.kind,
      input.description,
      normalizedInput,
      linkedPosition,
    ),
  };
}

async function validateSellDoesNotExceedHolding(
  listAccessiblePortfolioTransactions: ListAccessiblePortfolioTransactions,
  input: CreatePortfolioTransactionInput,
  normalizedInput: NormalizedTransactionPayload & {
    kind: PortfolioTransactionKind;
  },
  accountKind: PortfolioAccountKind,
): Promise<
  { ok: true } | { code: CreatePortfolioTransactionErrorCode; ok: false }
> {
  if (
    normalizedInput.kind !== PORTFOLIO_TRANSACTION_KINDS.sell ||
    !normalizedInput.positionId
  ) {
    return { ok: true };
  }

  const currentHolding = calculatePositionHoldingBeforeSubmittedTransaction(
    accountKind,
    normalizedInput.positionId,
    await listAccessiblePortfolioTransactions(input.profileId, input.accountId),
    getIgnoredTransactionId(input),
  );
  const sellValue =
    getPortfolioAccountTradeInputMode(accountKind) ===
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
      ? normalizedInput.amount
      : normalizedInput.quantity;

  if (!sellValue) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity,
    };
  }

  const scale =
    getPortfolioAccountTradeInputMode(accountKind) ===
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
      ? 2
      : 8;

  return scaledDecimalToBigInt(sellValue, scale) >
    scaledDecimalToBigInt(currentHolding, scale)
    ? {
        ok: false,
        code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
      }
    : { ok: true };
}

function getIgnoredTransactionId(input: CreatePortfolioTransactionInput) {
  return 'transactionId' in input && typeof input.transactionId === 'string'
    ? input.transactionId
    : null;
}

function calculatePositionHoldingBeforeSubmittedTransaction(
  accountKind: PortfolioAccountKind,
  positionId: string,
  transactions: readonly PortfolioTransactionSummary[],
  ignoredTransactionId: string | null,
) {
  const tradeInputMode = getPortfolioAccountTradeInputMode(accountKind);
  const initialHolding =
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
      ? '0.00'
      : '0.00000000';
  const holdingsByPositionId = new Map([[positionId, initialHolding]]);

  for (const transaction of transactions) {
    if (
      transaction.id === ignoredTransactionId ||
      transaction.portfolioPositionId !== positionId ||
      !isPositionHoldingTransactionKind(transaction.kind)
    ) {
      continue;
    }

    const linkedTransaction = {
      ...transaction,
      portfolioPositionId: positionId,
    };

    if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly) {
      applyAmountHoldingTransaction(holdingsByPositionId, linkedTransaction);
      continue;
    }

    applyQuantityHoldingTransaction(holdingsByPositionId, linkedTransaction);
  }

  return holdingsByPositionId.get(positionId) ?? initialHolding;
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

    if (direction === 'neutral') {
      return total;
    }

    return direction === 'credit'
      ? total + amountInMinorUnits
      : total - amountInMinorUnits;
  }, 0);

  return minorUnitsToMoneyAmount(balanceInMinorUnits);
}

/**
 * Derives net cash contributions from explicit deposits and withdrawals only.
 *
 * @param transactions Transaction ledger rows to inspect.
 * @returns Deposits minus withdrawals as a normalized money string.
 */
export function calculatePortfolioNetCashContributions(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
) {
  const netContributionsInMinorUnits = transactions.reduce(
    (total, transaction) => {
      const amountInMinorUnits = moneyAmountToMinorUnits(transaction.amount);

      if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit) {
        return total + amountInMinorUnits;
      }

      if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal) {
        return total - amountInMinorUnits;
      }

      return total;
    },
    0,
  );

  return minorUnitsToMoneyAmount(netContributionsInMinorUnits);
}

/**
 * Derives dividend income and paid fees from portfolio transactions.
 *
 * @param transactions Transaction ledger rows to inspect.
 * @returns Separate normalized money totals for dividends and fees.
 */
export function calculatePortfolioIncomeAndFees(
  transactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'feeAmount' | 'kind'
  >[],
): PortfolioIncomeAndFeesSummary {
  const totals = transactions.reduce(
    (currentTotals, transaction) => {
      const feeAmountInMinorUnits = transaction.feeAmount
        ? moneyAmountToMinorUnits(transaction.feeAmount)
        : 0;

      if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.dividend) {
        return {
          dividendsInMinorUnits:
            currentTotals.dividendsInMinorUnits +
            moneyAmountToMinorUnits(transaction.amount),
          feesInMinorUnits:
            currentTotals.feesInMinorUnits + feeAmountInMinorUnits,
        };
      }

      if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.fee) {
        return {
          dividendsInMinorUnits: currentTotals.dividendsInMinorUnits,
          feesInMinorUnits:
            currentTotals.feesInMinorUnits +
            moneyAmountToMinorUnits(transaction.amount) +
            feeAmountInMinorUnits,
        };
      }

      return {
        dividendsInMinorUnits: currentTotals.dividendsInMinorUnits,
        feesInMinorUnits:
          currentTotals.feesInMinorUnits + feeAmountInMinorUnits,
      };
    },
    {
      dividendsInMinorUnits: 0,
      feesInMinorUnits: 0,
    },
  );

  return {
    dividendsTotal: minorUnitsToMoneyAmount(totals.dividendsInMinorUnits),
    feesTotal: minorUnitsToMoneyAmount(totals.feesInMinorUnits),
  };
}

/**
 * Derives current position holdings from the transaction ledger.
 */
export function calculatePortfolioPositionHoldings(
  accountKind: PortfolioAccountKind,
  positions: readonly PortfolioPositionSummary[],
  transactions: readonly PortfolioTransactionSummary[],
  valuationSnapshots: readonly Pick<
    PortfolioValuationSnapshotSummary,
    'portfolioPositionId'
  >[] = [],
): PortfolioPositionHoldingSummary[] {
  const tradeInputMode = getPortfolioAccountTradeInputMode(accountKind);
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const holdingsByPositionId = new Map<string, string>();
  const linkedHistoryPositionIds = new Set(
    valuationSnapshots.map((snapshot) => snapshot.portfolioPositionId),
  );

  for (const transaction of transactions) {
    if (transaction.portfolioPositionId) {
      linkedHistoryPositionIds.add(transaction.portfolioPositionId);
    }

    if (!isPositionHoldingTransaction(transaction, positionsById)) {
      continue;
    }

    const linkedTransaction = transaction as PortfolioTransactionSummary & {
      portfolioPositionId: string;
    };

    if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly) {
      applyAmountHoldingTransaction(holdingsByPositionId, linkedTransaction);
      continue;
    }

    applyQuantityHoldingTransaction(holdingsByPositionId, linkedTransaction);
  }

  return positions.map((position) => ({
    ...position,
    hasLinkedHistory: linkedHistoryPositionIds.has(position.id),
    holdingMetric:
      tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
        ? 'AMOUNT'
        : 'QUANTITY',
    holdingValue:
      holdingsByPositionId.get(position.id) ??
      (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
        ? '0.00'
        : '0.00000000'),
  }));
}

function isPositionHoldingTransaction(
  transaction: PortfolioTransactionSummary,
  positionsById: ReadonlyMap<string, PortfolioPositionSummary>,
) {
  return Boolean(
    transaction.portfolioPositionId &&
    positionsById.has(transaction.portfolioPositionId) &&
    (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
      transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
      transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell),
  );
}

function isPositionHoldingTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell
  );
}

/**
 * Applies one amount-based transaction to a support tracked in currency rather
 * than in units.
 */
function applyAmountHoldingTransaction(
  holdingsByPositionId: Map<string, string>,
  transaction: PortfolioTransactionSummary & {
    portfolioPositionId: string;
  },
) {
  const previousValue =
    holdingsByPositionId.get(transaction.portfolioPositionId) ?? '0.00';
  const nextValue =
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell
      ? subtractMoneyAmounts(previousValue, transaction.amount)
      : addMoneyAmounts(previousValue, transaction.amount);

  holdingsByPositionId.set(transaction.portfolioPositionId, nextValue);
}

/**
 * Applies one quantity-based transaction to a security or crypto position.
 */
function applyQuantityHoldingTransaction(
  holdingsByPositionId: Map<string, string>,
  transaction: PortfolioTransactionSummary & {
    portfolioPositionId: string;
  },
) {
  if (!transaction.quantity) {
    return;
  }

  const previousValue =
    holdingsByPositionId.get(transaction.portfolioPositionId) ?? '0.00000000';
  const nextValue =
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell
      ? subtractScaledDecimals(previousValue, transaction.quantity, 8)
      : addScaledDecimals(previousValue, transaction.quantity, 8);

  holdingsByPositionId.set(transaction.portfolioPositionId, nextValue);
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
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit ||
    kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal ||
    kind === PORTFOLIO_TRANSACTION_KINDS.fee ||
    PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS[accountKind].some(
      (allowedKind) => allowedKind === kind,
    )
  );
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
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
  description: string | null | undefined,
  normalizedInput: NormalizedTransactionPayload & {
    executedAt: Date;
  },
  linkedPosition: Awaited<ReturnType<FindAccessiblePortfolioPosition>>,
): PersistPortfolioTransactionInput {
  const tradeFields = getPersistTradeFields(accountKind, normalizedInput);

  return {
    portfolioAccountId,
    portfolioPositionId: linkedPosition?.id ?? null,
    kind,
    amount: normalizedInput.amount,
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
    description: normalizeOptionalText(description),
    executedAt: normalizedInput.executedAt,
    assetType: linkedPosition?.assetType ?? null,
    assetLabel: linkedPosition?.label ?? null,
    assetSymbol: linkedPosition?.symbol ?? null,
    assetIsin: linkedPosition?.isin ?? null,
    quantity: tradeFields.quantity,
    unitPrice: tradeFields.unitPrice,
    feeAmount: normalizedInput.feeAmount,
  };
}

/**
 * Drops quantity and unit price for amount-only account kinds such as
 * assurance-vie.
 */
function getPersistTradeFields(
  accountKind: PortfolioAccountKind,
  normalizedInput: NormalizedTransactionPayload,
) {
  return getPortfolioAccountTradeInputMode(accountKind) ===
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
  | (typeof PORTFOLIO_TRANSACTION_KINDS)['sell'] {
  return (
    value === PORTFOLIO_TRANSACTION_KINDS.buy ||
    value === PORTFOLIO_TRANSACTION_KINDS.sell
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

  const tradeInputMode = getPortfolioAccountTradeInputMode(input.accountKind);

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

  const tradeInputMode = getPortfolioAccountTradeInputMode(input.accountKind);

  if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly) {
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
      input.kind as
        | (typeof PORTFOLIO_TRANSACTION_KINDS)['buy']
        | (typeof PORTFOLIO_TRANSACTION_KINDS)['sell'],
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
    input.kind as
      | (typeof PORTFOLIO_TRANSACTION_KINDS)['buy']
      | (typeof PORTFOLIO_TRANSACTION_KINDS)['sell'],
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
function getPortfolioAccountTradeInputMode(
  accountKind: PortfolioAccountKind,
): PortfolioAccountTradeInputMode {
  return PORTFOLIO_ACCOUNT_KIND_TRADE_INPUT_MODES[accountKind];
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
  const normalizedValue = value?.trim() ?? '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    return null;
  }

  const normalizedDate = new Date(`${normalizedValue}T00:00:00.000Z`);

  return Number.isNaN(normalizedDate.getTime()) ? null : normalizedDate;
}

/**
 * Computes the net cash impact of one buy or sell expressed with quantity and
 * unit price.
 */
function calculateTradeTransactionAmount(
  kind:
    | (typeof PORTFOLIO_TRANSACTION_KINDS)['buy']
    | (typeof PORTFOLIO_TRANSACTION_KINDS)['sell'],
  quantity: string,
  unitPrice: string,
  feeAmount: string | null,
) {
  const grossInScale16 =
    scaledDecimalToBigInt(quantity, 8) * scaledDecimalToBigInt(unitPrice, 8);
  const grossInMinorUnits = roundScaledBigInt(grossInScale16, 16, 2);
  const feeInMinorUnits = feeAmount ? moneyAmountToMinorUnits(feeAmount) : 0;

  const netMinorUnits =
    kind === PORTFOLIO_TRANSACTION_KINDS.buy
      ? grossInMinorUnits + feeInMinorUnits
      : grossInMinorUnits - feeInMinorUnits;

  if (netMinorUnits <= 0) {
    return null;
  }

  return minorUnitsToMoneyAmount(netMinorUnits);
}

/**
 * Computes the net cash impact of one buy or sell already expressed as a gross
 * amount.
 */
function calculateTradeTransactionAmountFromGrossAmount(
  kind:
    | (typeof PORTFOLIO_TRANSACTION_KINDS)['buy']
    | (typeof PORTFOLIO_TRANSACTION_KINDS)['sell'],
  amount: string,
  feeAmount: string | null,
) {
  const grossInMinorUnits = moneyAmountToMinorUnits(amount);
  const feeInMinorUnits = feeAmount ? moneyAmountToMinorUnits(feeAmount) : 0;

  const netMinorUnits =
    kind === PORTFOLIO_TRANSACTION_KINDS.buy
      ? grossInMinorUnits + feeInMinorUnits
      : grossInMinorUnits - feeInMinorUnits;

  if (netMinorUnits <= 0) {
    return null;
  }

  return minorUnitsToMoneyAmount(netMinorUnits);
}

/**
 * Converts one decimal string into a scaled bigint for exact arithmetic.
 */
function scaledDecimalToBigInt(value: string, scale: number) {
  const [integerPart = '0', decimalPart = ''] = value.split('.');
  const normalizedDecimalPart = decimalPart.padEnd(scale, '0').slice(0, scale);

  return (
    BigInt(integerPart) * BigInt(10) ** BigInt(scale) +
    BigInt(normalizedDecimalPart || '0')
  );
}

/**
 * Rounds one scaled bigint down to a lower scale using half-up rounding.
 */
function roundScaledBigInt(value: bigint, fromScale: number, toScale: number) {
  if (fromScale <= toScale) {
    return Number(value * BigInt(10) ** BigInt(toScale - fromScale));
  }

  const divisor = BigInt(10) ** BigInt(fromScale - toScale);
  const quotient = value / divisor;
  const remainder = value % divisor;
  const rounded =
    remainder * BigInt(2) >= divisor ? quotient + BigInt(1) : quotient;

  return Number(rounded);
}

/**
 * Converts one normalized money string to integer minor units.
 */
function moneyAmountToMinorUnits(value: string) {
  return Math.round(Number(value) * 100);
}

/**
 * Converts integer minor units back to a normalized money string.
 */
function minorUnitsToMoneyAmount(value: number) {
  const sign = value < 0 ? '-' : '';
  const absoluteValue = Math.abs(value);
  const integerPart = Math.floor(absoluteValue / 100);
  const decimalPart = absoluteValue % 100;

  return `${sign}${integerPart}.${decimalPart.toString().padStart(2, '0')}`;
}

/**
 * Adds two normalized money amounts.
 */
function addMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) + moneyAmountToMinorUnits(right),
  );
}

/**
 * Subtracts one normalized money amount from another.
 */
function subtractMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) - moneyAmountToMinorUnits(right),
  );
}

/**
 * Adds two scaled decimal strings while preserving the requested precision.
 */
function addScaledDecimals(left: string, right: string, scale: number) {
  return scaledBigIntToDecimalString(
    scaledDecimalToBigInt(left, scale) + scaledDecimalToBigInt(right, scale),
    scale,
  );
}

/**
 * Subtracts one scaled decimal string from another while preserving the
 * requested precision.
 */
function subtractScaledDecimals(left: string, right: string, scale: number) {
  return scaledBigIntToDecimalString(
    scaledDecimalToBigInt(left, scale) - scaledDecimalToBigInt(right, scale),
    scale,
  );
}

/**
 * Converts one scaled bigint back to a normalized decimal string.
 */
function scaledBigIntToDecimalString(value: bigint, scale: number) {
  const zero = BigInt(0);
  const sign = value < zero ? '-' : '';
  const absoluteValue = value < zero ? value * BigInt(-1) : value;
  const divisor = BigInt(10) ** BigInt(scale);
  const integerPart = absoluteValue / divisor;
  const decimalPart = absoluteValue % divisor;

  return `${sign}${integerPart.toString()}.${decimalPart
    .toString()
    .padStart(scale, '0')}`;
}
