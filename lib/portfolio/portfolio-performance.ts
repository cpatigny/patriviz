/**
 * @fileoverview Pure portfolio performance helpers for dashboard analytics.
 */

import {
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { getPortfolioAccountBehavior } from './portfolio-account-behavior';
import { getPortfolioPositionCapabilities } from './portfolio-position-capabilities';

/**
 * Estimated gain or loss derived from current value and net contributions.
 */
export type PortfolioEstimatedGainLossSummary = {
  amount: string;
  rate: number | null;
};

/**
 * Unrealized gain or loss derived from current position values and cost basis.
 */
export type PortfolioUnrealizedGainLossSummary = {
  amount: string | null;
  costBasisTotal: string;
  currentValueTotal: string;
  excludedCashAccountNames: string[];
  excludedCashValueTotal: string;
  excludedUnmeasurablePositions: PortfolioUnrealizedGainLossExcludedPosition[];
  excludedUnmeasurablePositionsCount: number;
  excludedUnmeasurableValueTotal: string;
  rate: number | null;
};

/**
 * Valued position excluded from unrealized gain/loss because its cost basis
 * cannot be used safely.
 */
export type PortfolioUnrealizedGainLossExcludedPosition = {
  accountName: string;
  positionLabel: string;
};

/**
 * One dated point comparing invested capital with valued investments.
 */
export type PortfolioInvestmentValueTimelinePoint = {
  investedValue: string;
  totalValue: string;
  valuedAt: Date;
};

type PortfolioUnrealizedGainLossAccountInput = {
  accountName?: string | undefined;
  accountKind: PortfolioAccountKind;
  positions: readonly Pick<
    PortfolioPositionSummary,
    'assetType' | 'id' | 'label'
  >[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

const MAX_COST_BASIS_TO_CURRENT_VALUE_RATIO = 100;

type PortfolioUnrealizedGainLossTotals = {
  costBasisInMinorUnits: number;
  currentValueInMinorUnits: number;
  excludedCashAccountNames: Set<string>;
  excludedCashValueInMinorUnits: number;
  excludedUnmeasurablePositions: PortfolioUnrealizedGainLossExcludedPosition[];
  excludedUnmeasurablePositionsCount: number;
  excludedUnmeasurableValueInMinorUnits: number;
};

/**
 * Calculates the estimated portfolio result from current value and net
 * contributions.
 *
 * This is a contribution-adjusted result, not a strict unrealized gain/loss:
 * it includes valuation movement, dividends, fees, and realized effects already
 * reflected in the current portfolio value.
 *
 * @param currentValue Latest known total portfolio value.
 * @param netCashContributions Deposits minus withdrawals.
 * @returns Estimated result amount and rate when contributions are positive.
 */
export function calculatePortfolioEstimatedGainLoss(
  currentValue: string | null | undefined,
  netCashContributions: string,
): PortfolioEstimatedGainLossSummary | null {
  if (!currentValue) {
    return null;
  }

  const currentValueInMinorUnits = moneyAmountToMinorUnits(currentValue);
  const netContributionsInMinorUnits =
    moneyAmountToMinorUnits(netCashContributions);
  const amountInMinorUnits =
    currentValueInMinorUnits - netContributionsInMinorUnits;

  return {
    amount: minorUnitsToMoneyAmount(amountInMinorUnits),
    rate:
      netContributionsInMinorUnits > 0
        ? amountInMinorUnits / netContributionsInMinorUnits
        : null,
  };
}

/**
 * Calculates a historical invested-capital vs valued-investments timeline.
 *
 * The calculation uses measurable investable positions held on each timeline
 * point: bank savings accounts and cash positions are excluded, and positions
 * with an unusable cost basis are skipped so the two lines remain comparable.
 *
 * @param accounts Account histories used to derive dated values and cost basis.
 * @returns Timeline sorted newest first.
 */
export function calculatePortfolioInvestmentValueTimeline(
  accounts: readonly PortfolioUnrealizedGainLossAccountInput[],
): PortfolioInvestmentValueTimelinePoint[] {
  const investableAccounts = accounts.filter(
    (account) => !isAccountExcludedFromUnrealizedGainLoss(account.accountKind),
  );
  const dayKeys = getSortedValuationDayKeys(investableAccounts);

  return dayKeys
    .map((dayKey) => {
      const totals = calculateInvestmentValueTimelinePointTotals(
        investableAccounts,
        dayKey,
      );

      return {
        investedValue: minorUnitsToMoneyAmount(
          totals.investedValueInMinorUnits,
        ),
        totalValue: minorUnitsToMoneyAmount(totals.totalValueInMinorUnits),
        valuedAt: new Date(`${dayKey}T00:00:00.000Z`),
      };
    })
    .filter(
      (point) =>
        Number(point.investedValue) > 0 || Number(point.totalValue) > 0,
    )
    .reverse();
}

/**
 * Calculates unrealized gain/loss for currently held valued positions.
 *
 * Cost basis is derived from position opening, buy, and sell transactions.
 * Buy fees are already included in persisted buy amounts, and partial sells
 * reduce cost basis proportionally for quantity-tracked accounts.
 *
 * @param accounts Account histories used to derive current position value and
 * cost basis.
 * @returns Portfolio-level unrealized gain/loss and excluded value details, or
 * `null` when no valued position exists.
 */
export function calculatePortfolioUnrealizedGainLoss(
  accounts: readonly PortfolioUnrealizedGainLossAccountInput[],
): PortfolioUnrealizedGainLossSummary | null {
  const totals = accounts.reduce<PortfolioUnrealizedGainLossTotals>(
    (currentTotals, account) => {
      if (isAccountExcludedFromUnrealizedGainLoss(account.accountKind)) {
        return currentTotals;
      }

      const latestValuationsByPositionId = getLatestValuationsByPositionId(
        account.positions,
        account.valuationSnapshots,
      );
      const costBasisByPositionId = calculateAccountPositionCostBasis(
        account.accountKind,
        account.positions,
        account.transactions,
      );

      for (const position of account.positions) {
        const latestValuation = latestValuationsByPositionId.get(position.id);

        if (!latestValuation) {
          continue;
        }

        const latestValueInMinorUnits = moneyAmountToMinorUnits(
          latestValuation.value,
        );

        if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
          currentTotals.excludedCashValueInMinorUnits +=
            latestValueInMinorUnits;
          currentTotals.excludedCashAccountNames.add(
            account.accountName ?? 'Compte',
          );
          continue;
        }

        const costBasis = costBasisByPositionId.get(position.id);

        if (
          !costBasis ||
          !isHeldCostBasis(costBasis) ||
          !isCoherentValuedCostBasis(costBasis, latestValueInMinorUnits)
        ) {
          if (latestValueInMinorUnits !== 0) {
            currentTotals.excludedUnmeasurablePositions.push({
              accountName: account.accountName ?? 'Compte',
              positionLabel: position.label,
            });
            currentTotals.excludedUnmeasurablePositionsCount += 1;
            currentTotals.excludedUnmeasurableValueInMinorUnits +=
              latestValueInMinorUnits;
          }
          continue;
        }

        currentTotals.currentValueInMinorUnits += latestValueInMinorUnits;
        currentTotals.costBasisInMinorUnits += costBasis.costBasisInMinorUnits;
      }

      return currentTotals;
    },
    {
      costBasisInMinorUnits: 0,
      currentValueInMinorUnits: 0,
      excludedCashAccountNames: new Set<string>(),
      excludedCashValueInMinorUnits: 0,
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueInMinorUnits: 0,
    } satisfies PortfolioUnrealizedGainLossTotals,
  );

  if (
    totals.currentValueInMinorUnits === 0 &&
    totals.costBasisInMinorUnits === 0 &&
    totals.excludedCashValueInMinorUnits === 0 &&
    totals.excludedUnmeasurableValueInMinorUnits === 0
  ) {
    return null;
  }

  const amountInMinorUnits =
    totals.currentValueInMinorUnits - totals.costBasisInMinorUnits;

  return {
    amount:
      totals.currentValueInMinorUnits === 0 &&
      totals.costBasisInMinorUnits === 0
        ? null
        : minorUnitsToMoneyAmount(amountInMinorUnits),
    costBasisTotal: minorUnitsToMoneyAmount(totals.costBasisInMinorUnits),
    currentValueTotal: minorUnitsToMoneyAmount(totals.currentValueInMinorUnits),
    excludedCashAccountNames: [...totals.excludedCashAccountNames],
    excludedCashValueTotal: minorUnitsToMoneyAmount(
      totals.excludedCashValueInMinorUnits,
    ),
    excludedUnmeasurablePositions: totals.excludedUnmeasurablePositions,
    excludedUnmeasurablePositionsCount:
      totals.excludedUnmeasurablePositionsCount,
    excludedUnmeasurableValueTotal: minorUnitsToMoneyAmount(
      totals.excludedUnmeasurableValueInMinorUnits,
    ),
    rate:
      totals.costBasisInMinorUnits > 0
        ? amountInMinorUnits / totals.costBasisInMinorUnits
        : null,
  };
}

type PositionCostBasis = {
  costBasisInMinorUnits: number;
  isMeasurable: boolean;
  quantity: bigint | null;
};

function getSortedValuationDayKeys(
  accounts: readonly PortfolioUnrealizedGainLossAccountInput[],
) {
  return [
    ...new Set(
      accounts.flatMap((account) =>
        account.valuationSnapshots.map((snapshot) =>
          snapshot.valuedAt.toISOString().slice(0, 10),
        ),
      ),
    ),
  ].sort();
}

function calculateInvestmentValueTimelinePointTotals(
  accounts: readonly PortfolioUnrealizedGainLossAccountInput[],
  dayKey: string,
) {
  let investedValueInMinorUnits = 0;
  let totalValueInMinorUnits = 0;

  for (const account of accounts) {
    const snapshotsUpToDay = account.valuationSnapshots.filter(
      (snapshot) => snapshot.valuedAt.toISOString().slice(0, 10) <= dayKey,
    );
    const transactionsUpToDay = account.transactions.filter(
      (transaction) =>
        transaction.executedAt.toISOString().slice(0, 10) <= dayKey,
    );
    const latestValuationsByPositionId = getLatestValuationsByPositionId(
      account.positions,
      snapshotsUpToDay,
    );
    const costBasisByPositionId = calculateAccountPositionCostBasis(
      account.accountKind,
      account.positions,
      transactionsUpToDay,
    );

    for (const position of account.positions) {
      if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
        continue;
      }

      const latestValuation = latestValuationsByPositionId.get(position.id);
      const costBasis = costBasisByPositionId.get(position.id);

      if (!latestValuation || !costBasis || !isHeldCostBasis(costBasis)) {
        continue;
      }

      const latestValueInMinorUnits = moneyAmountToMinorUnits(
        latestValuation.value,
      );

      if (!isCoherentValuedCostBasis(costBasis, latestValueInMinorUnits)) {
        continue;
      }

      investedValueInMinorUnits += costBasis.costBasisInMinorUnits;
      totalValueInMinorUnits += latestValueInMinorUnits;
    }
  }

  return {
    investedValueInMinorUnits,
    totalValueInMinorUnits,
  };
}

function isAccountExcludedFromUnrealizedGainLoss(
  accountKind: PortfolioAccountKind,
) {
  return getPortfolioAccountBehavior(accountKind).valuationFamily === 'BALANCE';
}

function calculateAccountPositionCostBasis(
  accountKind: PortfolioAccountKind,
  positions: readonly Pick<PortfolioPositionSummary, 'assetType' | 'id'>[],
  transactions: readonly PortfolioTransactionSummary[],
) {
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const positionIds = getInvestablePositionIds(positions);
  const costBasisByPositionId = new Map<string, PositionCostBasis>();

  for (const transaction of [...transactions].sort(compareTransactions)) {
    const portfolioPositionId = transaction.portfolioPositionId;

    if (!portfolioPositionId || !positionIds.has(portfolioPositionId)) {
      continue;
    }

    const linkedTransaction = {
      ...transaction,
      portfolioPositionId,
    };
    const position = positionsById.get(portfolioPositionId);

    if (!position) {
      continue;
    }

    const capabilities = getPortfolioPositionCapabilities(
      accountKind,
      position.assetType,
    );

    if (
      capabilities.costBasisMethod === 'NONE' ||
      capabilities.tradeInputMode ===
        PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
    ) {
      applyAmountOnlyCostBasisTransaction(
        costBasisByPositionId,
        linkedTransaction,
      );
      continue;
    }

    applyQuantityCostBasisTransaction(costBasisByPositionId, linkedTransaction);
  }

  return costBasisByPositionId;
}

function applyAmountOnlyCostBasisTransaction(
  costBasisByPositionId: Map<string, PositionCostBasis>,
  transaction: PortfolioTransactionSummary & { portfolioPositionId: string },
) {
  if (!isCostBasisTransactionKind(transaction.kind)) {
    return;
  }

  const previousCostBasis = costBasisByPositionId.get(
    transaction.portfolioPositionId,
  ) ?? {
    costBasisInMinorUnits: 0,
    isMeasurable: true,
    quantity: null,
  };
  const amountInMinorUnits = moneyAmountToMinorUnits(transaction.amount);
  const nextCostBasisInMinorUnits = isPositionDecreasingTransactionKind(
    transaction.kind,
  )
    ? Math.max(0, previousCostBasis.costBasisInMinorUnits - amountInMinorUnits)
    : previousCostBasis.costBasisInMinorUnits + amountInMinorUnits;

  costBasisByPositionId.set(transaction.portfolioPositionId, {
    costBasisInMinorUnits: nextCostBasisInMinorUnits,
    isMeasurable: previousCostBasis.isMeasurable,
    quantity: null,
  });
}

function applyQuantityCostBasisTransaction(
  costBasisByPositionId: Map<string, PositionCostBasis>,
  transaction: PortfolioTransactionSummary & { portfolioPositionId: string },
) {
  if (!isCostBasisTransactionKind(transaction.kind) || !transaction.quantity) {
    if (isCostBasisTransactionKind(transaction.kind)) {
      markPositionCostBasisUnmeasurable(
        costBasisByPositionId,
        transaction.portfolioPositionId,
      );
    }

    return;
  }

  const previousCostBasis = costBasisByPositionId.get(
    transaction.portfolioPositionId,
  ) ?? {
    costBasisInMinorUnits: 0,
    isMeasurable: true,
    quantity: BigInt(0),
  };
  const quantity = scaledDecimalToBigInt(transaction.quantity, 8);

  if (isPositionIncreasingTransactionKind(transaction.kind)) {
    const amountInMinorUnits = moneyAmountToMinorUnits(transaction.amount);

    if (amountInMinorUnits <= 0) {
      markPositionCostBasisUnmeasurable(
        costBasisByPositionId,
        transaction.portfolioPositionId,
      );
      return;
    }

    costBasisByPositionId.set(transaction.portfolioPositionId, {
      costBasisInMinorUnits:
        previousCostBasis.costBasisInMinorUnits + amountInMinorUnits,
      isMeasurable: previousCostBasis.isMeasurable,
      quantity: (previousCostBasis.quantity ?? BigInt(0)) + quantity,
    });
    return;
  }

  const previousQuantity = previousCostBasis.quantity ?? BigInt(0);

  if (previousQuantity <= BigInt(0)) {
    return;
  }

  if (quantity >= previousQuantity) {
    costBasisByPositionId.set(transaction.portfolioPositionId, {
      costBasisInMinorUnits: 0,
      isMeasurable: previousCostBasis.isMeasurable,
      quantity: BigInt(0),
    });
    return;
  }

  const removedCostBasisInMinorUnits = Number(
    (BigInt(previousCostBasis.costBasisInMinorUnits) * quantity) /
      previousQuantity,
  );

  costBasisByPositionId.set(transaction.portfolioPositionId, {
    costBasisInMinorUnits:
      previousCostBasis.costBasisInMinorUnits - removedCostBasisInMinorUnits,
    isMeasurable: previousCostBasis.isMeasurable,
    quantity: previousQuantity - quantity,
  });
}

function isHeldCostBasis(costBasis: PositionCostBasis) {
  if (!costBasis.isMeasurable) {
    return false;
  }

  return costBasis.quantity === null
    ? costBasis.costBasisInMinorUnits > 0
    : costBasis.quantity > BigInt(0);
}

function isCoherentValuedCostBasis(
  costBasis: PositionCostBasis,
  currentValueInMinorUnits: number,
) {
  if (currentValueInMinorUnits < 0 || costBasis.costBasisInMinorUnits < 0) {
    return false;
  }

  if (currentValueInMinorUnits === 0) {
    return costBasis.costBasisInMinorUnits === 0;
  }

  return (
    costBasis.costBasisInMinorUnits / currentValueInMinorUnits <=
    MAX_COST_BASIS_TO_CURRENT_VALUE_RATIO
  );
}

function markPositionCostBasisUnmeasurable(
  costBasisByPositionId: Map<string, PositionCostBasis>,
  positionId: string,
) {
  const previousCostBasis = costBasisByPositionId.get(positionId) ?? {
    costBasisInMinorUnits: 0,
    isMeasurable: true,
    quantity: BigInt(0),
  };

  costBasisByPositionId.set(positionId, {
    ...previousCostBasis,
    isMeasurable: false,
  });
}

function isCostBasisTransactionKind(kind: PortfolioTransactionSummary['kind']) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function isPositionIncreasingTransactionKind(
  kind: PortfolioTransactionSummary['kind'],
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn
  );
}

function isPositionDecreasingTransactionKind(
  kind: PortfolioTransactionSummary['kind'],
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function getLatestValuationsByPositionId(
  positions: readonly Pick<PortfolioPositionSummary, 'assetType' | 'id'>[],
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const positionIds = getPositionIds(positions);
  const latestValuationsByPositionId = new Map<
    string,
    PortfolioValuationSnapshotSummary
  >();

  for (const snapshot of [...snapshots].sort(compareSnapshotsDescending)) {
    if (
      latestValuationsByPositionId.has(snapshot.portfolioPositionId) ||
      !positionIds.has(snapshot.portfolioPositionId)
    ) {
      continue;
    }

    latestValuationsByPositionId.set(snapshot.portfolioPositionId, snapshot);
  }

  return latestValuationsByPositionId;
}

function getPositionIds(
  positions: readonly Pick<PortfolioPositionSummary, 'id'>[],
) {
  return new Set(positions.map((position) => position.id));
}

function getInvestablePositionIds(
  positions: readonly Pick<PortfolioPositionSummary, 'assetType' | 'id'>[],
) {
  return new Set(
    positions
      .filter(
        (position) =>
          position.assetType !== PORTFOLIO_POSITION_ASSET_TYPES.cash,
      )
      .map((position) => position.id),
  );
}

function moneyAmountToMinorUnits(amount: string) {
  const normalizedAmount = amount.trim();
  const isNegative = normalizedAmount.startsWith('-');
  const absoluteAmount = isNegative
    ? normalizedAmount.slice(1)
    : normalizedAmount;
  const [wholePart = '0', decimalPart = ''] = absoluteAmount.split('.');
  const minorUnits =
    Number(wholePart) * 100 + Number((decimalPart + '00').slice(0, 2));

  return isNegative ? -minorUnits : minorUnits;
}

function minorUnitsToMoneyAmount(value: number) {
  const sign = value < 0 ? '-' : '';
  const absoluteValue = Math.abs(value);
  const wholePart = Math.floor(absoluteValue / 100);
  const decimalPart = String(absoluteValue % 100).padStart(2, '0');

  return `${sign}${wholePart}.${decimalPart}`;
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
