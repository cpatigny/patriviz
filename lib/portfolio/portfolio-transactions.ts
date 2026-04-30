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

export type CreatePortfolioTransactionResult =
  | { ok: true; transaction: PortfolioTransactionSummary }
  | { code: CreatePortfolioTransactionErrorCode; ok: false };

type NormalizedTransactionPayload = {
  amount: string;
  feeAmount: string | null;
  positionId: string | null;
  quantity: string | null;
  unitPrice: string | null;
};

/**
 * Creates one normalized account transaction for a profile-owned account.
 */
export async function createPortfolioTransaction(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  persistPortfolioTransaction: PersistPortfolioTransaction,
  input: CreatePortfolioTransactionInput,
): Promise<CreatePortfolioTransactionResult> {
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

  const transaction = await persistPortfolioTransaction(
    buildPersistPortfolioTransactionInput(
      accessibleAccount.id,
      accessibleAccount.kind,
      normalizedInput.kind,
      input.description,
      normalizedInput,
      linkedPosition,
    ),
  );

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
 * Derives current position holdings from the transaction ledger.
 */
export function calculatePortfolioPositionHoldings(
  accountKind: PortfolioAccountKind,
  positions: readonly PortfolioPositionSummary[],
  transactions: readonly PortfolioTransactionSummary[],
): PortfolioPositionHoldingSummary[] {
  const tradeInputMode = getPortfolioAccountTradeInputMode(accountKind);
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const holdingsByPositionId = new Map<string, string>();

  for (const transaction of transactions) {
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

function isPortfolioTransactionKind(
  value?: string | null,
): value is PortfolioTransactionKind {
  return Object.values(PORTFOLIO_TRANSACTION_KINDS).includes(
    value as PortfolioTransactionKind,
  );
}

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

function isPositionOpeningTransactionKind(
  value: PortfolioTransactionKind,
): value is (typeof PORTFOLIO_TRANSACTION_KINDS)['positionOpening'] {
  return value === PORTFOLIO_TRANSACTION_KINDS.positionOpening;
}

function isPositionLinkedAmountTransactionKind(
  value: PortfolioTransactionKind,
): value is (typeof PORTFOLIO_TRANSACTION_KINDS)['dividend'] {
  return value === PORTFOLIO_TRANSACTION_KINDS.dividend;
}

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

function getPortfolioAccountTradeInputMode(
  accountKind: PortfolioAccountKind,
): PortfolioAccountTradeInputMode {
  return PORTFOLIO_ACCOUNT_KIND_TRADE_INPUT_MODES[accountKind];
}

function normalizeRequiredText(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';
  return normalizedValue || null;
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

function normalizePositiveInteger(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!/^\d+$/.test(normalizedValue)) {
    return null;
  }

  return Number(normalizedValue) > 0 ? normalizedValue : null;
}

function normalizeSecurityQuantity(value?: string | null) {
  const normalizedValue = normalizePositiveInteger(value);

  return normalizedValue ? normalizeScaledDecimal(normalizedValue, 8) : null;
}

function normalizeSecurityUnitPrice(value?: string | null) {
  const normalizedValue = normalizeMoneyAmount(value);

  return normalizedValue ? normalizeScaledDecimal(normalizedValue, 8) : null;
}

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

function normalizeDateOnly(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    return null;
  }

  const normalizedDate = new Date(`${normalizedValue}T00:00:00.000Z`);

  return Number.isNaN(normalizedDate.getTime()) ? null : normalizedDate;
}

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

function scaledDecimalToBigInt(value: string, scale: number) {
  const [integerPart = '0', decimalPart = ''] = value.split('.');
  const normalizedDecimalPart = decimalPart.padEnd(scale, '0').slice(0, scale);

  return (
    BigInt(integerPart) * BigInt(10) ** BigInt(scale) +
    BigInt(normalizedDecimalPart || '0')
  );
}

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

function addMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) + moneyAmountToMinorUnits(right),
  );
}

function subtractMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) - moneyAmountToMinorUnits(right),
  );
}

function addScaledDecimals(left: string, right: string, scale: number) {
  return scaledBigIntToDecimalString(
    scaledDecimalToBigInt(left, scale) + scaledDecimalToBigInt(right, scale),
    scale,
  );
}

function subtractScaledDecimals(left: string, right: string, scale: number) {
  return scaledBigIntToDecimalString(
    scaledDecimalToBigInt(left, scale) - scaledDecimalToBigInt(right, scale),
    scale,
  );
}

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
