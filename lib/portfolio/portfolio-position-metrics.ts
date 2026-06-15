/**
 * @fileoverview Pure position-level allocation, cost, and return metrics for
 * account detail views.
 */

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioPositionSummary,
  PortfolioTaxExitMode,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { isSingleBalancePortfolioAccountKind } from './portfolio-account-behavior';
import {
  calculatePortfolioAccountPositionCostBasis,
  isHeldCostBasis,
  type PortfolioPositionCostBasis,
  isCoherentValuedCostBasis,
} from './tax/estimates/portfolio-cost-basis';
import {
  calculatePortfolioUnrealizedGainTaxEstimate,
  type PortfolioTaxProfile,
} from './tax/estimates/portfolio-tax-estimates';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from './tax/shared/portfolio-tax-money';
import type { PortfolioPositionInternalRateOfReturnStatus } from './portfolio-position-metric-display';

const DAYS_PER_YEAR = 365;
const IRR_MIN_RATE = -0.9999;
const IRR_MAX_RATE = 1000;
const IRR_MAX_ITERATIONS = 100;
const IRR_TOLERANCE = 0.0000001;
const IRR_MIN_DISPLAY_HISTORY_DAYS = 365;
const IRR_ONE_YEAR_TARGET_DAYS = 365;
const IRR_ONE_YEAR_ANCHOR_MIN_DAYS = 335;
const IRR_ONE_YEAR_ANCHOR_MAX_DAYS = 395;

export type PortfolioPositionMetricsSummary = {
  averageCost: number | null;
  estimatedNetUnrealizedGainLossAmount: number | null;
  internalRateOfReturn: number | null;
  internalRateOfReturnOneYear: number | null;
  internalRateOfReturnOneYearStatus: PortfolioPositionInternalRateOfReturnStatus;
  internalRateOfReturnStatus: PortfolioPositionInternalRateOfReturnStatus;
  portfolioPositionId: string;
  timeWeightedReturn: number | null;
  unrealizedGainLossAmount: number | null;
  unrealizedGainLossRate: number | null;
  weight: number | null;
};

type CalculatePortfolioPositionMetricsInput = {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  estimatedAt?: Date | undefined;
  openedAt?: Date | undefined;
  perAnnuityStartAge?: number | null | undefined;
  perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
  perContributionDeductibility?:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps?: number | null | undefined;
  positions: readonly Pick<
    PortfolioPositionSummary,
    'assetType' | 'id' | 'isArchived' | 'label'
  >[];
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
  taxLots?: readonly PortfolioTaxLotSummary[] | undefined;
  taxProfile?: PortfolioTaxProfile | undefined;
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

type PositionCashFlow = {
  amount: number;
  occurredAt: Date;
};

/**
 * Calculates display-ready numeric metrics for each position in one account.
 *
 * @param input Account positions, transactions, and valuation snapshots used
 * to derive allocation, PRU, TWR, and TRI.
 * @returns Metrics keyed by position id in a stable map.
 */
export function calculatePortfolioPositionMetrics({
  accountId,
  accountKind,
  accountName,
  estimatedAt,
  openedAt,
  perAnnuityStartAge,
  perAnnuityType,
  perContributionDeductibility,
  perDeductedContributionShareBps,
  positions,
  taxExitMode,
  taxLots = [],
  taxProfile,
  transactions,
  valuationSnapshots,
}: CalculatePortfolioPositionMetricsInput) {
  const latestValuationsByPositionId =
    getLatestValuationsByPositionId(valuationSnapshots);
  const valuationSnapshotsByPositionId =
    groupValuationSnapshotsByPositionId(valuationSnapshots);
  const transactionsByPositionId = groupTransactionsByPositionId(transactions);
  const costBasisByPositionId = calculatePortfolioAccountPositionCostBasis(
    accountKind,
    positions,
    transactions,
  );
  const positionValueTotalCents = isSingleBalancePortfolioAccountKind(
    accountKind,
  )
    ? 0
    : calculateActivePositionValueTotalCents(
        positions,
        latestValuationsByPositionId,
      );
  const metricsByPositionId = new Map<
    string,
    PortfolioPositionMetricsSummary
  >();

  for (const position of positions) {
    const latestValuation = latestValuationsByPositionId.get(position.id);
    const positionTransactions =
      transactionsByPositionId.get(position.id) ?? [];
    const positionValuations =
      valuationSnapshotsByPositionId.get(position.id) ?? [];
    const costBasis = costBasisByPositionId.get(position.id) ?? null;

    const internalRateOfReturn = calculateInternalRateOfReturn(
      positionTransactions,
      latestValuation,
    );
    const internalRateOfReturnOneYear = calculateOneYearInternalRateOfReturn(
      positionTransactions,
      positionValuations,
      latestValuation,
    );
    const unrealizedGainLoss = calculatePositionUnrealizedGainLoss(
      costBasis,
      latestValuation,
    );
    const estimatedNetUnrealizedGainLoss =
      calculatePositionEstimatedNetUnrealizedGainLoss({
        accountId,
        accountKind,
        accountName,
        estimatedAt,
        openedAt,
        perAnnuityStartAge,
        perAnnuityType,
        perContributionDeductibility,
        perDeductedContributionShareBps,
        positionId: position.id,
        taxExitMode,
        taxLots,
        taxProfile,
        unrealizedGainLoss,
      });

    metricsByPositionId.set(position.id, {
      averageCost: calculateAverageCost(costBasis),
      estimatedNetUnrealizedGainLossAmount: estimatedNetUnrealizedGainLoss,
      internalRateOfReturn: internalRateOfReturn.value,
      internalRateOfReturnOneYear: internalRateOfReturnOneYear.value,
      internalRateOfReturnOneYearStatus: internalRateOfReturnOneYear.status,
      internalRateOfReturnStatus: internalRateOfReturn.status,
      portfolioPositionId: position.id,
      timeWeightedReturn: calculateTimeWeightedReturn(
        positionTransactions,
        positionValuations,
      ),
      unrealizedGainLossAmount: unrealizedGainLoss?.amount ?? null,
      unrealizedGainLossRate: unrealizedGainLoss?.rate ?? null,
      weight: calculatePositionWeight(
        position,
        latestValuation,
        positionValueTotalCents,
      ),
    });
  }

  return metricsByPositionId;
}

function calculateActivePositionValueTotalCents(
  positions: readonly Pick<PortfolioPositionSummary, 'id' | 'isArchived'>[],
  latestValuationsByPositionId: ReadonlyMap<
    string,
    PortfolioValuationSnapshotSummary
  >,
) {
  return positions.reduce((total, position) => {
    if (position.isArchived) {
      return total;
    }

    const latestValuation = latestValuationsByPositionId.get(position.id);

    return latestValuation
      ? total + moneyAmountToCents(latestValuation.value)
      : total;
  }, 0);
}

function calculatePositionWeight(
  position: Pick<PortfolioPositionSummary, 'isArchived'>,
  latestValuation: PortfolioValuationSnapshotSummary | undefined,
  positionValueTotalCents: number,
) {
  if (position.isArchived || !latestValuation || positionValueTotalCents <= 0) {
    return null;
  }

  return moneyAmountToCents(latestValuation.value) / positionValueTotalCents;
}

function calculateAverageCost(costBasis: PortfolioPositionCostBasis | null) {
  if (
    !costBasis ||
    !isHeldCostBasis(costBasis) ||
    costBasis.quantity === null ||
    costBasis.quantity <= BigInt(0)
  ) {
    return null;
  }

  return costBasis.costBasisCents / 100 / (Number(costBasis.quantity) / 1e8);
}

type PositionUnrealizedGainLoss = {
  amount: number;
  costBasisTotal: number;
  currentValueTotal: number;
  rate: number | null;
};

function calculatePositionUnrealizedGainLoss(
  costBasis: PortfolioPositionCostBasis | null,
  latestValuation: PortfolioValuationSnapshotSummary | undefined,
): PositionUnrealizedGainLoss | null {
  if (!latestValuation || !costBasis || !isHeldCostBasis(costBasis)) {
    return null;
  }

  const currentValueCents = moneyAmountToCents(latestValuation.value);

  if (!isCoherentValuedCostBasis(costBasis, currentValueCents)) {
    return null;
  }

  const amountCents = currentValueCents - costBasis.costBasisCents;

  return {
    amount: amountCents / 100,
    costBasisTotal: costBasis.costBasisCents / 100,
    currentValueTotal: currentValueCents / 100,
    rate:
      costBasis.costBasisCents > 0
        ? amountCents / costBasis.costBasisCents
        : null,
  };
}

function calculatePositionEstimatedNetUnrealizedGainLoss({
  accountId,
  accountKind,
  accountName,
  estimatedAt,
  openedAt,
  perAnnuityStartAge,
  perAnnuityType,
  perContributionDeductibility,
  perDeductedContributionShareBps,
  positionId,
  taxExitMode,
  taxLots,
  taxProfile,
  unrealizedGainLoss,
}: {
  accountId?: string | undefined;
  accountKind: PortfolioAccountKind;
  accountName?: string | undefined;
  estimatedAt?: Date | undefined;
  openedAt?: Date | undefined;
  perAnnuityStartAge?: number | null | undefined;
  perAnnuityType?: PortfolioPerAnnuityType | null | undefined;
  perContributionDeductibility?:
    | PortfolioPerContributionDeductibility
    | null
    | undefined;
  perDeductedContributionShareBps?: number | null | undefined;
  positionId: string;
  taxExitMode?: PortfolioTaxExitMode | null | undefined;
  taxLots: readonly PortfolioTaxLotSummary[];
  taxProfile?: PortfolioTaxProfile | undefined;
  unrealizedGainLoss: PositionUnrealizedGainLoss | null;
}) {
  if (!openedAt || !unrealizedGainLoss) {
    return null;
  }

  const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
    accountId,
    accountKind,
    accountName,
    estimatedAt,
    openedAt,
    perAnnuityStartAge,
    perAnnuityType,
    perContributionDeductibility,
    perDeductedContributionShareBps,
    taxExitMode,
    taxLots: taxLots.filter(
      (taxLot) => taxLot.portfolioPositionId === positionId,
    ),
    taxProfile,
    unrealizedGainLoss: {
      amount: centsToMoneyAmount(Math.round(unrealizedGainLoss.amount * 100)),
      costBasisTotal: centsToMoneyAmount(
        Math.round(unrealizedGainLoss.costBasisTotal * 100),
      ),
      currentValueTotal: centsToMoneyAmount(
        Math.round(unrealizedGainLoss.currentValueTotal * 100),
      ),
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: unrealizedGainLoss.rate,
    },
  });

  return estimate.afterTaxGainCents === null
    ? null
    : estimate.afterTaxGainCents / 100;
}

function calculateTimeWeightedReturn(
  transactions: readonly PortfolioTransactionSummary[],
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const sortedValuations = [...valuationSnapshots].sort(compareSnapshots);

  if (sortedValuations.length < 2) {
    return null;
  }

  let compoundedReturn = 1;

  for (let index = 1; index < sortedValuations.length; index += 1) {
    const startValuation = sortedValuations[index - 1];
    const endValuation = sortedValuations[index];

    if (!startValuation || !endValuation) {
      return null;
    }

    const startValue = moneyAmountToCents(startValuation.value);
    const endValue = moneyAmountToCents(endValuation.value);

    if (startValue <= 0) {
      return null;
    }

    const netFlow = transactions
      .filter(
        (transaction) =>
          transaction.executedAt.getTime() >
            startValuation.valuedAt.getTime() &&
          transaction.executedAt.getTime() <= endValuation.valuedAt.getTime(),
      )
      .reduce(
        (total, transaction) =>
          total + getTimeWeightedReturnFlowAmount(transaction),
        0,
      );
    const periodFactor = (endValue - netFlow) / startValue;

    if (periodFactor < 0) {
      return null;
    }

    compoundedReturn *= periodFactor;
  }

  return compoundedReturn - 1;
}

function calculateInternalRateOfReturn(
  transactions: readonly PortfolioTransactionSummary[],
  latestValuation: PortfolioValuationSnapshotSummary | undefined,
) {
  if (!latestValuation) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  const cashFlows = transactions
    .map(getInternalRateOfReturnCashFlow)
    .filter(isPositionCashFlow);
  const terminalValue = moneyAmountToCents(latestValuation.value);

  if (terminalValue > 0) {
    cashFlows.push({
      amount: terminalValue,
      occurredAt: latestValuation.valuedAt,
    });
  }

  if (
    cashFlows.length < 2 ||
    !cashFlows.some((cashFlow) => cashFlow.amount < 0) ||
    !cashFlows.some((cashFlow) => cashFlow.amount > 0)
  ) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  if (hasShortInternalRateOfReturnHistory(cashFlows)) {
    return createInternalRateOfReturnResult(null, 'short_history');
  }

  const value = solveAnnualizedInternalRateOfReturn(cashFlows);

  if (value === null) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  return createInternalRateOfReturnResult(value, 'available');
}

function calculateOneYearInternalRateOfReturn(
  transactions: readonly PortfolioTransactionSummary[],
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  latestValuation: PortfolioValuationSnapshotSummary | undefined,
) {
  if (!latestValuation) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  const startValuation = findOneYearStartValuation(
    valuationSnapshots,
    latestValuation,
  );

  if (!startValuation) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  const startValue = moneyAmountToCents(startValuation.value);

  if (startValue <= 0) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  const cashFlows: PositionCashFlow[] = [
    {
      amount: -startValue,
      occurredAt: startValuation.valuedAt,
    },
    ...transactions
      .filter(
        (transaction) =>
          transaction.executedAt.getTime() >
            startValuation.valuedAt.getTime() &&
          transaction.executedAt.getTime() <=
            latestValuation.valuedAt.getTime(),
      )
      .map(getInternalRateOfReturnCashFlow)
      .filter(isPositionCashFlow),
  ];
  const terminalValue = moneyAmountToCents(latestValuation.value);

  if (terminalValue > 0) {
    cashFlows.push({
      amount: terminalValue,
      occurredAt: latestValuation.valuedAt,
    });
  }

  if (
    cashFlows.length < 2 ||
    !cashFlows.some((cashFlow) => cashFlow.amount < 0) ||
    !cashFlows.some((cashFlow) => cashFlow.amount > 0)
  ) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  const value = solveAnnualizedInternalRateOfReturn(cashFlows);

  if (value === null) {
    return createInternalRateOfReturnResult(null, 'not_calculable');
  }

  return createInternalRateOfReturnResult(value, 'available');
}

function findOneYearStartValuation(
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  latestValuation: PortfolioValuationSnapshotSummary,
) {
  const latestTime = latestValuation.valuedAt.getTime();

  return [...valuationSnapshots]
    .filter((valuationSnapshot) => {
      const daysBeforeLatest =
        (latestTime - valuationSnapshot.valuedAt.getTime()) /
        (24 * 60 * 60 * 1000);

      return (
        daysBeforeLatest >= IRR_ONE_YEAR_ANCHOR_MIN_DAYS &&
        daysBeforeLatest <= IRR_ONE_YEAR_ANCHOR_MAX_DAYS
      );
    })
    .sort(
      (left, right) =>
        getOneYearAnchorDistance(left, latestValuation) -
          getOneYearAnchorDistance(right, latestValuation) ||
        compareSnapshotsDescending(left, right),
    )[0];
}

function getOneYearAnchorDistance(
  valuationSnapshot: PortfolioValuationSnapshotSummary,
  latestValuation: PortfolioValuationSnapshotSummary,
) {
  const daysBeforeLatest =
    (latestValuation.valuedAt.getTime() -
      valuationSnapshot.valuedAt.getTime()) /
    (24 * 60 * 60 * 1000);

  return Math.abs(daysBeforeLatest - IRR_ONE_YEAR_TARGET_DAYS);
}

function createInternalRateOfReturnResult(
  value: number | null,
  status: PortfolioPositionInternalRateOfReturnStatus,
) {
  return { status, value };
}

function hasShortInternalRateOfReturnHistory(
  cashFlows: readonly PositionCashFlow[],
) {
  const sortedCashFlows = [...cashFlows].sort(
    (left, right) => left.occurredAt.getTime() - right.occurredAt.getTime(),
  );
  const firstCashFlowDate = sortedCashFlows[0]?.occurredAt;
  const lastCashFlowDate = sortedCashFlows.at(-1)?.occurredAt;

  if (!firstCashFlowDate || !lastCashFlowDate) {
    return true;
  }

  const historyDays =
    (lastCashFlowDate.getTime() - firstCashFlowDate.getTime()) /
    (24 * 60 * 60 * 1000);

  return historyDays < IRR_MIN_DISPLAY_HISTORY_DAYS;
}

function solveAnnualizedInternalRateOfReturn(cashFlows: PositionCashFlow[]) {
  const sortedCashFlows = [...cashFlows].sort(
    (left, right) => left.occurredAt.getTime() - right.occurredAt.getTime(),
  );
  const firstCashFlowDate = sortedCashFlows[0]?.occurredAt;

  if (!firstCashFlowDate) {
    return null;
  }

  let lowRate = IRR_MIN_RATE;
  let highRate = 1;
  let lowValue = calculateNetPresentValue(
    sortedCashFlows,
    firstCashFlowDate,
    lowRate,
  );
  let highValue = calculateNetPresentValue(
    sortedCashFlows,
    firstCashFlowDate,
    highRate,
  );

  while (lowValue * highValue > 0 && highRate < IRR_MAX_RATE) {
    highRate *= 2;
    highValue = calculateNetPresentValue(
      sortedCashFlows,
      firstCashFlowDate,
      highRate,
    );
  }

  if (lowValue * highValue > 0) {
    return null;
  }

  for (let index = 0; index < IRR_MAX_ITERATIONS; index += 1) {
    const midRate = (lowRate + highRate) / 2;
    const midValue = calculateNetPresentValue(
      sortedCashFlows,
      firstCashFlowDate,
      midRate,
    );

    if (Math.abs(midValue) < IRR_TOLERANCE) {
      return midRate;
    }

    if (lowValue * midValue <= 0) {
      highRate = midRate;
      continue;
    }

    lowRate = midRate;
    lowValue = midValue;
  }

  return (lowRate + highRate) / 2;
}

function calculateNetPresentValue(
  cashFlows: readonly PositionCashFlow[],
  firstCashFlowDate: Date,
  rate: number,
) {
  return cashFlows.reduce((total, cashFlow) => {
    const years =
      (cashFlow.occurredAt.getTime() - firstCashFlowDate.getTime()) /
      (DAYS_PER_YEAR * 24 * 60 * 60 * 1000);

    return total + cashFlow.amount / (1 + rate) ** years;
  }, 0);
}

function getTimeWeightedReturnFlowAmount(
  transaction: PortfolioTransactionSummary,
) {
  if (isPositionIncreasingFlow(transaction.kind)) {
    return moneyAmountToCents(transaction.amount);
  }

  if (isPositionDecreasingFlow(transaction.kind)) {
    return -moneyAmountToCents(transaction.amount);
  }

  return 0;
}

function getInternalRateOfReturnCashFlow(
  transaction: PortfolioTransactionSummary,
): PositionCashFlow | null {
  if (isPositionIncreasingFlow(transaction.kind)) {
    return {
      amount: -moneyAmountToCents(transaction.amount),
      occurredAt: transaction.executedAt,
    };
  }

  if (isPositionDecreasingFlow(transaction.kind)) {
    return {
      amount: moneyAmountToCents(transaction.amount),
      occurredAt: transaction.executedAt,
    };
  }

  if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.fee) {
    return {
      amount: -moneyAmountToCents(transaction.amount),
      occurredAt: transaction.executedAt,
    };
  }

  return null;
}

function isPositionIncreasingFlow(kind: PortfolioTransactionSummary['kind']) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn
  );
}

function isPositionDecreasingFlow(kind: PortfolioTransactionSummary['kind']) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut ||
    kind === PORTFOLIO_TRANSACTION_KINDS.dividend
  );
}

function groupTransactionsByPositionId(
  transactions: readonly PortfolioTransactionSummary[],
) {
  const transactionsByPositionId = new Map<
    string,
    PortfolioTransactionSummary[]
  >();

  for (const transaction of transactions) {
    if (!transaction.portfolioPositionId) {
      continue;
    }

    const positionTransactions = transactionsByPositionId.get(
      transaction.portfolioPositionId,
    );

    if (positionTransactions) {
      positionTransactions.push(transaction);
      continue;
    }

    transactionsByPositionId.set(transaction.portfolioPositionId, [
      transaction,
    ]);
  }

  return transactionsByPositionId;
}

function groupValuationSnapshotsByPositionId(
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const valuationSnapshotsByPositionId = new Map<
    string,
    PortfolioValuationSnapshotSummary[]
  >();

  for (const valuationSnapshot of valuationSnapshots) {
    const positionSnapshots = valuationSnapshotsByPositionId.get(
      valuationSnapshot.portfolioPositionId,
    );

    if (positionSnapshots) {
      positionSnapshots.push(valuationSnapshot);
      continue;
    }

    valuationSnapshotsByPositionId.set(valuationSnapshot.portfolioPositionId, [
      valuationSnapshot,
    ]);
  }

  return valuationSnapshotsByPositionId;
}

function getLatestValuationsByPositionId(
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const latestValuationsByPositionId = new Map<
    string,
    PortfolioValuationSnapshotSummary
  >();

  for (const valuationSnapshot of [...valuationSnapshots].sort(
    compareSnapshotsDescending,
  )) {
    if (
      latestValuationsByPositionId.has(valuationSnapshot.portfolioPositionId)
    ) {
      continue;
    }

    latestValuationsByPositionId.set(
      valuationSnapshot.portfolioPositionId,
      valuationSnapshot,
    );
  }

  return latestValuationsByPositionId;
}

function compareSnapshots(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return (
    left.valuedAt.getTime() - right.valuedAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

function compareSnapshotsDescending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return -compareSnapshots(left, right);
}

function isPositionCashFlow(
  value: PositionCashFlow | null,
): value is PositionCashFlow {
  return value !== null && value.amount !== 0;
}
