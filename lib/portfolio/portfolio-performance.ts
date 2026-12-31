/**
 * @fileoverview Pure portfolio performance helpers for dashboard analytics.
 */

import { reconcilePortfolioDisposals } from './portfolio-disposal-valuations';
import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioCorporateActionSummary,
} from '@/lib/types/portfolio';
import { getPortfolioAccountBehavior } from './portfolio-account-behavior';
import {
  calculatePortfolioAccountPositionCostBasis,
  calculatePortfolioAccountPositionCostBasisByDay,
  isCoherentValuedCostBasis,
  isHeldCostBasis,
} from './tax/estimates/portfolio-cost-basis';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from './tax/shared/portfolio-tax-money';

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
  corporateActions?: readonly PortfolioCorporateActionSummary[];
  accountName?: string | undefined;
  accountKind: PortfolioAccountKind;
  positions: readonly Pick<
    PortfolioPositionSummary,
    'assetType' | 'id' | 'label'
  >[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

type PortfolioUnrealizedGainLossTotals = {
  costBasisInMinorUnits: number;
  currentValueInMinorUnits: number;
  excludedCashAccountNames: Set<string>;
  excludedCashValueInMinorUnits: number;
  excludedUnmeasurablePositions: PortfolioUnrealizedGainLossExcludedPosition[];
  excludedUnmeasurablePositionsCount: number;
  excludedUnmeasurableValueInMinorUnits: number;
};

type InvestmentTimelineAccountState = {
  account: PortfolioUnrealizedGainLossAccountInput;
  costBasisByDay: Map<
    string,
    ReturnType<typeof calculatePortfolioAccountPositionCostBasis>
  >;
  latestValuationsByDay: Map<
    string,
    Map<string, PortfolioValuationSnapshotSummary>
  >;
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

  const currentValueInMinorUnits = moneyAmountToCents(currentValue);
  const netContributionsInMinorUnits = moneyAmountToCents(netCashContributions);
  const amountInMinorUnits =
    currentValueInMinorUnits - netContributionsInMinorUnits;

  return {
    amount: centsToMoneyAmount(amountInMinorUnits),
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
  options: { maxTimelinePoints?: number } = {},
): PortfolioInvestmentValueTimelinePoint[] {
  const investableAccounts = accounts
    .map((account) => ({
      ...account,
      valuationSnapshots: reconcilePortfolioDisposals(account),
    }))
    .filter(
      (account) =>
        !isAccountExcludedFromUnrealizedGainLoss(account.accountKind),
    );
  const dayKeys = selectInvestmentTimelineDayKeys(
    getSortedValuationDayKeys(investableAccounts),
    options.maxTimelinePoints,
  );
  const accountStates = createInvestmentTimelineAccountStates(
    investableAccounts,
    dayKeys,
  );

  return dayKeys
    .map((dayKey) => {
      const totals = calculateInvestmentValueTimelinePointTotals(
        accountStates,
        dayKey,
      );

      return {
        investedValue: centsToMoneyAmount(totals.investedValueInMinorUnits),
        totalValue: centsToMoneyAmount(totals.totalValueInMinorUnits),
        valuedAt: new Date(`${dayKey}T00:00:00.000Z`),
      };
    })
    .filter(
      (point) =>
        Number(point.investedValue) > 0 || Number(point.totalValue) > 0,
    )
    .reverse();
}

function selectInvestmentTimelineDayKeys(
  dayKeys: readonly string[],
  maxTimelinePoints: number | undefined,
) {
  if (!maxTimelinePoints || dayKeys.length <= maxTimelinePoints) {
    return dayKeys;
  }

  const selectedDayKeys = new Set<string>();
  const lastIndex = dayKeys.length - 1;

  for (let index = 0; index < maxTimelinePoints; index += 1) {
    const sourceIndex = Math.round(
      (index * lastIndex) / (maxTimelinePoints - 1),
    );
    selectedDayKeys.add(dayKeys[sourceIndex]!);
  }

  selectedDayKeys.add(dayKeys[lastIndex]!);

  return [...selectedDayKeys].sort();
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
        reconcilePortfolioDisposals(account),
      );
      const costBasisByPositionId = calculatePortfolioAccountPositionCostBasis(
        account.accountKind,
        account.positions,
        account.transactions,
        account.corporateActions ?? [],
      );

      for (const position of account.positions) {
        const latestValuation = latestValuationsByPositionId.get(position.id);

        if (!latestValuation) {
          continue;
        }

        const latestValueInMinorUnits = moneyAmountToCents(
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
        currentTotals.costBasisInMinorUnits += costBasis.costBasisCents;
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
        : centsToMoneyAmount(amountInMinorUnits),
    costBasisTotal: centsToMoneyAmount(totals.costBasisInMinorUnits),
    currentValueTotal: centsToMoneyAmount(totals.currentValueInMinorUnits),
    excludedCashAccountNames: [...totals.excludedCashAccountNames],
    excludedCashValueTotal: centsToMoneyAmount(
      totals.excludedCashValueInMinorUnits,
    ),
    excludedUnmeasurablePositions: totals.excludedUnmeasurablePositions,
    excludedUnmeasurablePositionsCount:
      totals.excludedUnmeasurablePositionsCount,
    excludedUnmeasurableValueTotal: centsToMoneyAmount(
      totals.excludedUnmeasurableValueInMinorUnits,
    ),
    rate:
      totals.costBasisInMinorUnits > 0
        ? amountInMinorUnits / totals.costBasisInMinorUnits
        : null,
  };
}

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
  accountStates: readonly InvestmentTimelineAccountState[],
  dayKey: string,
) {
  let investedValueInMinorUnits = 0;
  let totalValueInMinorUnits = 0;

  for (const accountState of accountStates) {
    const { account } = accountState;
    const latestValuationsByPositionId =
      accountState.latestValuationsByDay.get(dayKey) ?? new Map();
    const costBasisByPositionId =
      accountState.costBasisByDay.get(dayKey) ?? new Map();

    for (const position of account.positions) {
      if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
        continue;
      }

      const latestValuation = latestValuationsByPositionId.get(position.id);
      const costBasis = costBasisByPositionId.get(position.id);

      if (!latestValuation || !costBasis || !isHeldCostBasis(costBasis)) {
        continue;
      }

      const latestValueInMinorUnits = moneyAmountToCents(latestValuation.value);

      if (!isCoherentValuedCostBasis(costBasis, latestValueInMinorUnits)) {
        continue;
      }

      investedValueInMinorUnits += costBasis.costBasisCents;
      totalValueInMinorUnits += latestValueInMinorUnits;
    }
  }

  return {
    investedValueInMinorUnits,
    totalValueInMinorUnits,
  };
}

function createInvestmentTimelineAccountStates(
  accounts: readonly PortfolioUnrealizedGainLossAccountInput[],
  dayKeys: readonly string[],
): InvestmentTimelineAccountState[] {
  return accounts.map((account) => ({
    account,
    costBasisByDay: calculatePortfolioAccountPositionCostBasisByDay(
      account.accountKind,
      account.positions,
      account.transactions,
      dayKeys,
      account.corporateActions ?? [],
    ),
    latestValuationsByDay: getLatestValuationsByDay(account, dayKeys),
  }));
}

function getLatestValuationsByDay(
  account: PortfolioUnrealizedGainLossAccountInput,
  dayKeys: readonly string[],
) {
  const positionIds = getPositionIds(account.positions);
  const sortedSnapshots = [...account.valuationSnapshots].sort(
    compareSnapshotsAscending,
  );
  const latestValuationsByPositionId = new Map<
    string,
    PortfolioValuationSnapshotSummary
  >();
  const latestValuationsByDay = new Map<
    string,
    Map<string, PortfolioValuationSnapshotSummary>
  >();
  let snapshotCursor = 0;

  for (const dayKey of dayKeys) {
    while (
      snapshotCursor < sortedSnapshots.length &&
      getDayKey(sortedSnapshots[snapshotCursor]!.valuedAt) <= dayKey
    ) {
      const snapshot = sortedSnapshots[snapshotCursor]!;

      if (positionIds.has(snapshot.portfolioPositionId)) {
        latestValuationsByPositionId.set(
          snapshot.portfolioPositionId,
          snapshot,
        );
      }

      snapshotCursor += 1;
    }

    latestValuationsByDay.set(dayKey, new Map(latestValuationsByPositionId));
  }

  return latestValuationsByDay;
}

function isAccountExcludedFromUnrealizedGainLoss(
  accountKind: PortfolioAccountKind,
) {
  return getPortfolioAccountBehavior(accountKind).valuationFamily === 'BALANCE';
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

function compareSnapshotsDescending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return compareSnapshotsAscending(right, left);
}

function compareSnapshotsAscending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return (
    left.valuedAt.getTime() - right.valuedAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function getDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}
