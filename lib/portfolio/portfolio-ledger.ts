/**
 * @fileoverview Pure portfolio ledger calculations for cash, income, fees, and
 * current position holdings derived from persisted transactions.
 */

import {
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_DIRECTIONS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import {
  getDefaultPortfolioAccountTradeInputMode,
  getPortfolioPositionCapabilities,
} from './portfolio-position-capabilities';

/**
 * Income and fee totals derived from transaction history.
 */
export type PortfolioIncomeAndFeesSummary = {
  couponsTotal: string;
  distributionsTotal: string;
  dividendsTotal: string;
  feesTotal: string;
  incomeTotal: string;
  otherIncomeTotal: string;
};

/**
 * Derives the current holding for one position before a submitted transaction
 * is applied.
 *
 * @param accountKind Account kind controlling amount or quantity ledger mode.
 * @param positionId Position whose current holding should be derived.
 * @param transactions Account ledger rows to inspect.
 * @param ignoredTransactionId Existing transaction id to omit during edits.
 * @returns Normalized amount or quantity held before the submitted operation.
 */
export function calculatePositionHoldingBeforeSubmittedTransaction(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionSummary['assetType'] | null,
  positionId: string,
  transactions: readonly PortfolioTransactionSummary[],
  ignoredTransactionId: string | null,
) {
  const tradeInputMode = assetType
    ? getPortfolioPositionCapabilities(accountKind, assetType).tradeInputMode
    : getDefaultPortfolioAccountTradeInputMode(accountKind);
  const initialHolding = getInitialHoldingValue(tradeInputMode);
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
 *
 * @param transactions Account ledger rows to inspect.
 * @returns Normalized money amount representing available cash.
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
 * Derives typed position income and paid fees from portfolio transactions.
 *
 * @param transactions Transaction ledger rows to inspect.
 * @returns Normalized money totals for income categories and fees.
 */
export function calculatePortfolioIncomeAndFees(
  transactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'assetType' | 'feeAmount' | 'kind'
  >[],
): PortfolioIncomeAndFeesSummary {
  const totals = transactions.reduce(createIncomeAndFeeTotals, {
    couponsInMinorUnits: 0,
    distributionsInMinorUnits: 0,
    dividendsInMinorUnits: 0,
    feesInMinorUnits: 0,
    incomeInMinorUnits: 0,
    otherIncomeInMinorUnits: 0,
  });

  return {
    couponsTotal: minorUnitsToMoneyAmount(totals.couponsInMinorUnits),
    distributionsTotal: minorUnitsToMoneyAmount(
      totals.distributionsInMinorUnits,
    ),
    dividendsTotal: minorUnitsToMoneyAmount(totals.dividendsInMinorUnits),
    feesTotal: minorUnitsToMoneyAmount(totals.feesInMinorUnits),
    incomeTotal: minorUnitsToMoneyAmount(totals.incomeInMinorUnits),
    otherIncomeTotal: minorUnitsToMoneyAmount(totals.otherIncomeInMinorUnits),
  };
}

type IncomeAndFeeTotals = {
  couponsInMinorUnits: number;
  distributionsInMinorUnits: number;
  dividendsInMinorUnits: number;
  feesInMinorUnits: number;
  incomeInMinorUnits: number;
  otherIncomeInMinorUnits: number;
};

function createIncomeAndFeeTotals(
  currentTotals: IncomeAndFeeTotals,
  transaction: Pick<
    PortfolioTransactionSummary,
    'amount' | 'assetType' | 'feeAmount' | 'kind'
  >,
): IncomeAndFeeTotals {
  const feeAmountInMinorUnits = transaction.feeAmount
    ? moneyAmountToMinorUnits(transaction.feeAmount)
    : 0;

  if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.dividend) {
    const incomeTotals = addIncomeByAssetType(
      currentTotals,
      transaction.assetType,
      moneyAmountToMinorUnits(transaction.amount),
    );

    return {
      ...incomeTotals,
      feesInMinorUnits: currentTotals.feesInMinorUnits + feeAmountInMinorUnits,
    };
  }

  if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.fee) {
    return {
      ...currentTotals,
      feesInMinorUnits:
        currentTotals.feesInMinorUnits +
        moneyAmountToMinorUnits(transaction.amount) +
        feeAmountInMinorUnits,
    };
  }

  return {
    ...currentTotals,
    feesInMinorUnits: currentTotals.feesInMinorUnits + feeAmountInMinorUnits,
  };
}

function addIncomeByAssetType(
  totals: IncomeAndFeeTotals,
  assetType: PortfolioTransactionSummary['assetType'],
  amountInMinorUnits: number,
): IncomeAndFeeTotals {
  const nextTotals = {
    ...totals,
    incomeInMinorUnits: totals.incomeInMinorUnits + amountInMinorUnits,
  };

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return {
      ...nextTotals,
      couponsInMinorUnits: totals.couponsInMinorUnits + amountInMinorUnits,
    };
  }

  if (isDistributionAssetType(assetType)) {
    return {
      ...nextTotals,
      distributionsInMinorUnits:
        totals.distributionsInMinorUnits + amountInMinorUnits,
    };
  }

  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf
  ) {
    return {
      ...nextTotals,
      dividendsInMinorUnits: totals.dividendsInMinorUnits + amountInMinorUnits,
    };
  }

  return {
    ...nextTotals,
    otherIncomeInMinorUnits:
      totals.otherIncomeInMinorUnits + amountInMinorUnits,
  };
}

function isDistributionAssetType(
  assetType: PortfolioTransactionSummary['assetType'],
) {
  return (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.fund ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.opcvm ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.sicav ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.fcp ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.euroFund ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi
  );
}

/**
 * Derives current position holdings from the transaction ledger.
 *
 * @param accountKind Account kind controlling amount or quantity ledger mode.
 * @param positions Position shells to enrich with current holding metadata.
 * @param transactions Account transactions used as the source ledger.
 * @param valuationSnapshots Optional snapshots that count as linked history.
 * @returns Position summaries enriched with holding metric and value.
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
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const holdingsByPositionId = new Map<string, string>();
  const holdingHistoryPositionIds = new Set<string>();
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

    const portfolioPositionId = transaction.portfolioPositionId;

    if (!portfolioPositionId) {
      continue;
    }

    holdingHistoryPositionIds.add(portfolioPositionId);

    const linkedTransaction: PortfolioTransactionSummary & {
      portfolioPositionId: string;
    } = {
      ...transaction,
      portfolioPositionId,
    };
    const position = positionsById.get(linkedTransaction.portfolioPositionId);
    const tradeInputMode = position
      ? getPortfolioPositionCapabilities(accountKind, position.assetType)
          .tradeInputMode
      : getDefaultPortfolioAccountTradeInputMode(accountKind);

    if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly) {
      applyAmountHoldingTransaction(holdingsByPositionId, linkedTransaction);
      continue;
    }

    applyQuantityHoldingTransaction(holdingsByPositionId, linkedTransaction);
  }

  return positions.map((position) => {
    const capabilities = getPortfolioPositionCapabilities(
      accountKind,
      position.assetType,
    );

    return {
      ...position,
      hasHoldingHistory: holdingHistoryPositionIds.has(position.id),
      hasLinkedHistory: linkedHistoryPositionIds.has(position.id),
      holdingMetric: capabilities.holdingMetric,
      holdingValue:
        holdingsByPositionId.get(position.id) ??
        getInitialHoldingValue(capabilities.tradeInputMode),
    };
  });
}

/**
 * Converts a normalized decimal string into a scaled integer for exact
 * comparison.
 *
 * @param value Decimal string to scale.
 * @param scale Number of decimal digits to preserve.
 * @returns BigInt integer representation.
 */
export function scaledDecimalToBigInt(value: string, scale: number) {
  const [integerPart, decimalPart = ''] = value.split('.');
  const normalizedDecimalPart = decimalPart.padEnd(scale, '0').slice(0, scale);

  return BigInt(`${integerPart}${normalizedDecimalPart}`);
}

/**
 * Converts a normalized money string to minor units.
 *
 * @param value Money string using dot decimal notation.
 * @returns Integer number of cents.
 */
export function moneyAmountToMinorUnits(value: string) {
  return Number(scaledDecimalToBigInt(value, 2));
}

/**
 * Converts integer minor units to a normalized money string.
 *
 * @param value Integer number of cents.
 * @returns Money string with two decimals.
 */
export function minorUnitsToMoneyAmount(value: number) {
  const sign = value < 0 ? '-' : '';
  const absoluteValue = Math.abs(value);
  const integerPart = Math.floor(absoluteValue / 100);
  const decimalPart = String(absoluteValue % 100).padStart(2, '0');

  return `${sign}${integerPart}.${decimalPart}`;
}

/**
 * Adds two normalized money amounts.
 *
 * @param left First money amount.
 * @param right Second money amount.
 * @returns Sum as a normalized money string.
 */
export function addMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) + moneyAmountToMinorUnits(right),
  );
}

/**
 * Subtracts one normalized money amount from another.
 *
 * @param left Base money amount.
 * @param right Money amount to subtract.
 * @returns Difference as a normalized money string.
 */
export function subtractMoneyAmounts(left: string, right: string) {
  return minorUnitsToMoneyAmount(
    moneyAmountToMinorUnits(left) - moneyAmountToMinorUnits(right),
  );
}

/**
 * Adds two normalized decimals at a fixed scale.
 *
 * @param left First decimal value.
 * @param right Second decimal value.
 * @param scale Number of decimal digits to preserve.
 * @returns Sum as a scaled decimal string.
 */
export function addScaledDecimals(left: string, right: string, scale: number) {
  return scaledIntegerToDecimalString(
    scaledDecimalToBigInt(left, scale) + scaledDecimalToBigInt(right, scale),
    scale,
  );
}

/**
 * Subtracts one normalized decimal from another at a fixed scale.
 *
 * @param left Base decimal value.
 * @param right Decimal value to subtract.
 * @param scale Number of decimal digits to preserve.
 * @returns Difference as a scaled decimal string.
 */
export function subtractScaledDecimals(
  left: string,
  right: string,
  scale: number,
) {
  return scaledIntegerToDecimalString(
    scaledDecimalToBigInt(left, scale) - scaledDecimalToBigInt(right, scale),
    scale,
  );
}

function getInitialHoldingValue(
  tradeInputMode: PortfolioAccountTradeInputMode,
) {
  return tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
    ? '0.00'
    : '0.00000000';
}

function isPositionHoldingTransaction(
  transaction: PortfolioTransactionSummary,
  positionsById: ReadonlyMap<string, PortfolioPositionSummary>,
) {
  return Boolean(
    transaction.portfolioPositionId &&
    positionsById.has(transaction.portfolioPositionId) &&
    isPositionHoldingTransactionKind(transaction.kind),
  );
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

function applyAmountHoldingTransaction(
  holdingsByPositionId: Map<string, string>,
  transaction: PortfolioTransactionSummary & {
    portfolioPositionId: string;
  },
) {
  const previousValue =
    holdingsByPositionId.get(transaction.portfolioPositionId) ?? '0.00';
  const nextValue = isPositionDecreasingTransactionKind(transaction.kind)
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
  const nextValue = isPositionDecreasingTransactionKind(transaction.kind)
    ? subtractScaledDecimals(previousValue, transaction.quantity, 8)
    : addScaledDecimals(previousValue, transaction.quantity, 8);

  holdingsByPositionId.set(transaction.portfolioPositionId, nextValue);
}

function isPositionDecreasingTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function scaledIntegerToDecimalString(value: bigint, scale: number) {
  const zero = BigInt(0);
  const sign = value < zero ? '-' : '';
  const absoluteValue = value < zero ? -value : value;
  const paddedValue = absoluteValue.toString().padStart(scale + 1, '0');
  const integerPart = paddedValue.slice(0, -scale);
  const decimalPart = paddedValue.slice(-scale);

  return `${sign}${integerPart}.${decimalPart}`;
}
