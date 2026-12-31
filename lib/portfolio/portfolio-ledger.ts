/**
 * @fileoverview Pure portfolio ledger calculations for cash, income, fees, and
 * current position holdings derived from persisted transactions.
 */

import {
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES,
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
  PortfolioCorporateActionSummary,
} from '@/lib/types/portfolio';
import {
  getDefaultPortfolioAccountTradeInputMode,
  getPortfolioPositionCapabilities,
} from './portfolio-position-capabilities';
import { isSingleBalancePortfolioAccountKind } from './portfolio-account-behavior';
import {
  addMoneyAmounts as addMoneyAmountsInternal,
  decimalStringToScaledBigInt,
  minorUnitsToMoneyAmount as minorUnitsToMoneyAmountInternal,
  moneyAmountToMinorUnits as moneyAmountToMinorUnitsInternal,
  subtractMoneyAmounts as subtractMoneyAmountsInternal,
  scaledBigIntToDecimalString,
} from './money';
import {
  calculatePortfolioCorporateActionQuantity,
  getPortfolioCorporateActionQuantityDifference,
} from './portfolio-corporate-action-math';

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

type PortfolioTransactionCashFlowDirection = 'credit' | 'debit' | 'neutral';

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
  accountKind: PortfolioAccountKind,
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
): string;
export function calculatePortfolioAccountCashBalance(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
): string;
export function calculatePortfolioAccountCashBalance(
  accountKindOrTransactions:
    | PortfolioAccountKind
    | readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
  maybeTransactions?: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'kind'
  >[],
) {
  const accountKind =
    typeof accountKindOrTransactions === 'string'
      ? accountKindOrTransactions
      : PORTFOLIO_ACCOUNT_KINDS.brokerage;
  const transactions =
    typeof accountKindOrTransactions === 'string'
      ? (maybeTransactions ?? [])
      : accountKindOrTransactions;
  const balanceInMinorUnits = transactions.reduce((total, transaction) => {
    const amountInMinorUnits = moneyAmountToMinorUnits(transaction.amount);
    const direction = getPortfolioTransactionCashFlowDirection(
      accountKind,
      transaction.kind,
    );

    if (direction === 'neutral') {
      return total;
    }

    return direction === 'credit'
      ? total + amountInMinorUnits
      : total - amountInMinorUnits;
  }, BigInt(0));

  return minorUnitsToMoneyAmount(balanceInMinorUnits);
}

/**
 * Derives net cash contributions from explicit deposits and withdrawals only.
 *
 * @param transactions Transaction ledger rows to inspect.
 * @returns Deposits minus withdrawals as a normalized money string.
 */
export function calculatePortfolioNetCashContributions(
  accountKind: PortfolioAccountKind,
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
): string;
export function calculatePortfolioNetCashContributions(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
): string;
export function calculatePortfolioNetCashContributions(
  accountKindOrTransactions:
    | PortfolioAccountKind
    | readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
  maybeTransactions?: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'kind'
  >[],
) {
  const accountKind =
    typeof accountKindOrTransactions === 'string'
      ? accountKindOrTransactions
      : PORTFOLIO_ACCOUNT_KINDS.brokerage;
  const transactions =
    typeof accountKindOrTransactions === 'string'
      ? (maybeTransactions ?? [])
      : accountKindOrTransactions;
  const netContributionsInMinorUnits = transactions.reduce(
    (total, transaction) => {
      const amountInMinorUnits = moneyAmountToMinorUnits(transaction.amount);

      if (isContributionTransactionKind(accountKind, transaction.kind)) {
        return total + amountInMinorUnits;
      }

      if (isWithdrawalTransactionKind(accountKind, transaction.kind)) {
        return total - amountInMinorUnits;
      }

      return total;
    },
    BigInt(0),
  );

  return minorUnitsToMoneyAmount(netContributionsInMinorUnits);
}

/**
 * Returns the account-level cash-flow direction for one transaction kind.
 *
 * @param accountKind Account wrapper that controls product-specific movement
 * semantics.
 * @param kind Transaction kind to classify.
 * @returns Cash-flow direction used by account aggregates and history totals.
 */
export function getPortfolioTransactionCashFlowDirection(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
): PortfolioTransactionCashFlowDirection {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    return getSingleBalanceTransactionCashFlowDirection(kind);
  }

  return PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[kind];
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
    couponsInMinorUnits: BigInt(0),
    distributionsInMinorUnits: BigInt(0),
    dividendsInMinorUnits: BigInt(0),
    feesInMinorUnits: BigInt(0),
    incomeInMinorUnits: BigInt(0),
    otherIncomeInMinorUnits: BigInt(0),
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
  couponsInMinorUnits: bigint;
  distributionsInMinorUnits: bigint;
  dividendsInMinorUnits: bigint;
  feesInMinorUnits: bigint;
  incomeInMinorUnits: bigint;
  otherIncomeInMinorUnits: bigint;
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
    : BigInt(0);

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
  amountInMinorUnits: bigint,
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

function getSingleBalanceTransactionCashFlowDirection(
  kind: PortfolioTransactionKind,
): PortfolioTransactionCashFlowDirection {
  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    kind === PORTFOLIO_TRANSACTION_KINDS.dividend
  ) {
    return 'credit';
  }

  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut ||
    kind === PORTFOLIO_TRANSACTION_KINDS.fee
  ) {
    return 'debit';
  }

  return 'neutral';
}

function isContributionTransactionKind(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
) {
  if (kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit) {
    return true;
  }

  return (
    isSingleBalancePortfolioAccountKind(accountKind) &&
    (kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
      kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn)
  );
}

function isWithdrawalTransactionKind(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
) {
  if (kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal) {
    return true;
  }

  return (
    isSingleBalancePortfolioAccountKind(accountKind) &&
    (kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
      kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut)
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
    'portfolioPositionId' | 'valuedAt'
  >[] = [],
  corporateActions: readonly PortfolioCorporateActionSummary[] = [],
): PortfolioPositionHoldingSummary[] {
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const holdingsByPositionId = new Map<string, string>();
  const holdingHistoryPositionIds = new Set<string>();
  const firstHoldingTransactionAtByPositionId = new Map<string, Date>();
  const latestHoldingTransactionAtByPositionId = new Map<string, Date>();
  const latestValuationInvalidatingHoldingEventAtByPositionId = new Map<
    string,
    Date
  >();
  const linkedHistoryPositionIds = new Set(
    valuationSnapshots.map((snapshot) => snapshot.portfolioPositionId),
  );
  const firstValuationAtByPositionId =
    getFirstValuationAtByPositionId(valuationSnapshots);
  const latestValuationAtByPositionId =
    getLatestValuationAtByPositionId(valuationSnapshots);

  const holdingEvents = orderPortfolioHoldingEvents(
    transactions,
    corporateActions,
  );

  for (const event of holdingEvents) {
    if (event.type === 'CORPORATE_ACTION') {
      const quantityBeforeAction = holdingsByPositionId.get(
        event.corporateAction.portfolioPositionId,
      );
      linkedHistoryPositionIds.add(event.corporateAction.portfolioPositionId);
      holdingHistoryPositionIds.add(event.corporateAction.portfolioPositionId);
      holdingsByPositionId.set(
        event.corporateAction.portfolioPositionId,
        event.corporateAction.resultingQuantity,
      );
      rememberFirstHoldingTransactionAt(
        firstHoldingTransactionAtByPositionId,
        event.corporateAction.portfolioPositionId,
        event.corporateAction.effectiveAt,
      );
      rememberLatestHoldingTransactionAt(
        latestHoldingTransactionAtByPositionId,
        event.corporateAction.portfolioPositionId,
        event.corporateAction.effectiveAt,
      );
      if (
        doesCorporateActionInvalidateLatestValuation(
          event.corporateAction,
          quantityBeforeAction,
        )
      ) {
        rememberLatestHoldingTransactionAt(
          latestValuationInvalidatingHoldingEventAtByPositionId,
          event.corporateAction.portfolioPositionId,
          event.corporateAction.effectiveAt,
        );
      }
      continue;
    }

    const { transaction } = event;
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
    rememberFirstHoldingTransactionAt(
      firstHoldingTransactionAtByPositionId,
      portfolioPositionId,
      transaction.executedAt,
    );
    rememberLatestHoldingTransactionAt(
      latestHoldingTransactionAtByPositionId,
      portfolioPositionId,
      transaction.executedAt,
    );
    rememberLatestHoldingTransactionAt(
      latestValuationInvalidatingHoldingEventAtByPositionId,
      portfolioPositionId,
      transaction.executedAt,
    );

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
      holdingChangeAfterLatestValuation: hasHoldingChangeAfterLatestValuation({
        latestHoldingTransactionAt:
          latestValuationInvalidatingHoldingEventAtByPositionId.get(
            position.id,
          ) ?? null,
        latestValuationAt:
          latestValuationAtByPositionId.get(position.id) ?? null,
      }),
      latestHoldingTransactionAt:
        latestHoldingTransactionAtByPositionId.get(position.id) ?? null,
      valuationBeforeFirstHoldingTransaction:
        hasValuationBeforeFirstHoldingTransaction({
          firstHoldingTransactionAt:
            firstHoldingTransactionAtByPositionId.get(position.id) ?? null,
          firstValuationAt:
            firstValuationAtByPositionId.get(position.id) ?? null,
        }),
    };
  });
}

/**
 * Returns whether an operation on securities makes the latest valuation stale.
 * An exact split changes units and PRU without changing the position's total
 * economic value; a reported quantity discrepancy still needs verification.
 */
function doesCorporateActionInvalidateLatestValuation(
  action: PortfolioCorporateActionSummary,
  replayedQuantityBefore: string | undefined,
) {
  if (
    action.resultingQuantitySource ===
    PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.calculated
  ) {
    return false;
  }
  const theoreticalQuantity =
    action.theoreticalQuantity ??
    getLegacyCorporateActionTheoreticalQuantity(action, replayedQuantityBefore);
  if (!theoreticalQuantity) return true;
  return (
    getPortfolioCorporateActionQuantityDifference(
      theoreticalQuantity,
      action.resultingQuantity,
    ).kind !== 'EXACT'
  );
}

function getLegacyCorporateActionTheoreticalQuantity(
  action: PortfolioCorporateActionSummary,
  replayedQuantityBefore: string | undefined,
) {
  const quantityBefore = action.quantityBefore ?? replayedQuantityBefore;
  if (!quantityBefore) return null;
  return calculatePortfolioCorporateActionQuantity(
    quantityBefore,
    action.ratioNumerator,
    action.ratioDenominator,
  );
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
  return decimalStringToScaledBigInt(value, scale);
}

/**
 * Converts a normalized money string to minor units.
 *
 * @param value Money string using dot decimal notation.
 * @returns Integer number of cents.
 */
export function moneyAmountToMinorUnits(value: string) {
  return moneyAmountToMinorUnitsInternal(value);
}

/**
 * Converts integer minor units to a normalized money string.
 *
 * @param value Integer number of cents.
 * @returns Money string with two decimals.
 */
export function minorUnitsToMoneyAmount(value: bigint | number) {
  return minorUnitsToMoneyAmountInternal(value);
}

/**
 * Adds two normalized money amounts.
 *
 * @param left First money amount.
 * @param right Second money amount.
 * @returns Sum as a normalized money string.
 */
export function addMoneyAmounts(left: string, right: string) {
  return addMoneyAmountsInternal(left, right);
}

/**
 * Subtracts one normalized money amount from another.
 *
 * @param left Base money amount.
 * @param right Money amount to subtract.
 * @returns Difference as a normalized money string.
 */
export function subtractMoneyAmounts(left: string, right: string) {
  return subtractMoneyAmountsInternal(left, right);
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
    !transaction.corporateActionId &&
    transaction.portfolioPositionId &&
    positionsById.has(transaction.portfolioPositionId) &&
    isPositionHoldingTransactionKind(transaction.kind),
  );
}

/** Identifies ledger changes distinct from income, fees and cash flows. */
export function isPositionHoldingTransactionKind(
  kind: PortfolioTransactionKind,
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

/**
 * Indexes the first known valuation date for each position.
 *
 * @param valuationSnapshots Valuation snapshots linked to tracked positions.
 * @returns Earliest valuation date keyed by position id.
 */
function getFirstValuationAtByPositionId(
  valuationSnapshots: readonly Pick<
    PortfolioValuationSnapshotSummary,
    'portfolioPositionId' | 'valuedAt'
  >[],
) {
  const firstValuationAtByPositionId = new Map<string, Date>();

  for (const snapshot of valuationSnapshots) {
    const existingDate = firstValuationAtByPositionId.get(
      snapshot.portfolioPositionId,
    );

    if (!existingDate || snapshot.valuedAt < existingDate) {
      firstValuationAtByPositionId.set(
        snapshot.portfolioPositionId,
        snapshot.valuedAt,
      );
    }
  }

  return firstValuationAtByPositionId;
}

/**
 * Indexes the latest known valuation date for each position.
 *
 * @param valuationSnapshots Valuation snapshots linked to tracked positions.
 * @returns Latest valuation date keyed by position id.
 */
function getLatestValuationAtByPositionId(
  valuationSnapshots: readonly Pick<
    PortfolioValuationSnapshotSummary,
    'portfolioPositionId' | 'valuedAt'
  >[],
) {
  const latestValuationAtByPositionId = new Map<string, Date>();

  for (const snapshot of valuationSnapshots) {
    const existingDate = latestValuationAtByPositionId.get(
      snapshot.portfolioPositionId,
    );

    if (!existingDate || snapshot.valuedAt > existingDate) {
      latestValuationAtByPositionId.set(
        snapshot.portfolioPositionId,
        snapshot.valuedAt,
      );
    }
  }

  return latestValuationAtByPositionId;
}

/**
 * Stores the first known transaction date that established a holding.
 *
 * @param firstHoldingTransactionAtByPositionId Mutable index to update.
 * @param positionId Position whose holding history is being tracked.
 * @param executedAt Transaction business date.
 */
function rememberFirstHoldingTransactionAt(
  firstHoldingTransactionAtByPositionId: Map<string, Date>,
  positionId: string,
  executedAt: Date,
) {
  const existingDate = firstHoldingTransactionAtByPositionId.get(positionId);

  if (!existingDate || executedAt < existingDate) {
    firstHoldingTransactionAtByPositionId.set(positionId, executedAt);
  }
}

/**
 * Stores the latest known transaction date that changed a holding.
 *
 * @param latestHoldingTransactionAtByPositionId Mutable index to update.
 * @param positionId Position whose holding history is being tracked.
 * @param executedAt Transaction business date.
 */
function rememberLatestHoldingTransactionAt(
  latestHoldingTransactionAtByPositionId: Map<string, Date>,
  positionId: string,
  executedAt: Date,
) {
  const existingDate = latestHoldingTransactionAtByPositionId.get(positionId);

  if (!existingDate || executedAt > existingDate) {
    latestHoldingTransactionAtByPositionId.set(positionId, executedAt);
  }
}

/**
 * Detects valuations dated before the first known buy or inbound transfer.
 *
 * @param input First valuation and holding transaction dates for one position.
 * @returns True when the valuation chronology needs a user-facing info hint.
 */
function hasValuationBeforeFirstHoldingTransaction(input: {
  firstHoldingTransactionAt: Date | null;
  firstValuationAt: Date | null;
}) {
  return Boolean(
    input.firstHoldingTransactionAt &&
    input.firstValuationAt &&
    input.firstValuationAt < input.firstHoldingTransactionAt,
  );
}

/**
 * Detects holding changes recorded after the latest known valuation.
 *
 * @param input Latest valuation and holding transaction dates for one position.
 * @returns True when the support should prompt for a refreshed valuation.
 */
function hasHoldingChangeAfterLatestValuation(input: {
  latestHoldingTransactionAt: Date | null;
  latestValuationAt: Date | null;
}) {
  return Boolean(
    input.latestHoldingTransactionAt &&
    input.latestValuationAt &&
    input.latestHoldingTransactionAt > input.latestValuationAt,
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

/** Identifies disposals whose proceeds cannot be carried as position value. */
export function isPositionDecreasingTransactionKind(
  kind: PortfolioTransactionKind,
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function scaledIntegerToDecimalString(value: bigint, scale: number) {
  return scaledBigIntToDecimalString(value, scale);
}

/** Orders corporate actions and trades exactly as in the holdings ledger. */
export function orderPortfolioHoldingEvents(
  transactions: readonly PortfolioTransactionSummary[],
  corporateActions: readonly PortfolioCorporateActionSummary[],
) {
  return [
    ...transactions.map((transaction) => ({
      date: transaction.executedAt,
      id: transaction.id,
      order: transaction.intradayOrder ?? 0,
      transaction,
      type: 'TRANSACTION' as const,
    })),
    ...corporateActions.map((corporateAction) => ({
      corporateAction,
      date: corporateAction.effectiveAt,
      id: corporateAction.id,
      order: corporateAction.intradayOrder,
      type: 'CORPORATE_ACTION' as const,
    })),
  ].sort(
    (left, right) =>
      left.date.getTime() - right.date.getTime() ||
      left.order - right.order ||
      left.id.localeCompare(right.id),
  );
}
