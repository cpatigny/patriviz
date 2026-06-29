/**
 * @fileoverview Pure annual portfolio performance calculations.
 */

import Decimal from 'decimal.js';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { isSingleBalancePortfolioAccountKind } from './portfolio-account-behavior';

/**
 * Quality and calculability state for one annual performance row.
 */
export type PortfolioAnnualPerformanceStatus =
  | 'complete'
  | 'insufficient_performance_data'
  | 'missing_end_value'
  | 'missing_start_value';

/**
 * Explicit calculation method used for materialized annual performance rows.
 */
export type PortfolioAnnualPerformanceMethod =
  | 'TWR_STRICT'
  | 'MODIFIED_DIETZ'
  | 'SIMPLE_APPROXIMATION'
  | 'NOT_COMPUTABLE';

export const PORTFOLIO_ANNUAL_PERFORMANCE_METHODS = {
  modifiedDietz: 'MODIFIED_DIETZ',
  notComputable: 'NOT_COMPUTABLE',
  simpleApproximation: 'SIMPLE_APPROXIMATION',
  twrStrict: 'TWR_STRICT',
} as const satisfies Record<string, PortfolioAnnualPerformanceMethod>;

/**
 * One calendar-year performance summary for an account or consolidated
 * portfolio.
 */
export type PortfolioAnnualPerformanceSummary = {
  endValue: Decimal | null;
  endValuedAt: Date | null;
  gainLossAmount: Decimal | null;
  label: string;
  method: PortfolioAnnualPerformanceMethod;
  netCashContributionsAmount: Decimal;
  performanceNeutralizedFlowsAmount: Decimal;
  performanceRate: number | null;
  startValue: Decimal | null;
  startValuedAt: Date | null;
  status: PortfolioAnnualPerformanceStatus;
  usesCarriedEndValue: boolean;
  usesCarriedStartValue: boolean;
  year: number;
};

/**
 * Minimal valued timeline point required by annual performance calculations.
 */
export type PortfolioAnnualPerformanceTimelinePoint = {
  totalValue: string;
  valuedAt: Date;
};

/**
 * Compact annual-performance input containing only boundary valuation anchors
 * and external cash flows that can affect the returned calendar-year rows.
 */
export type PortfolioAnnualPerformanceInput = {
  timeline: PortfolioAnnualPerformanceTimelinePoint[];
  transactions: Array<
    Pick<PortfolioTransactionSummary, 'amount' | 'executedAt' | 'kind'>
  >;
};

/**
 * Serializable annual performance row stored inside analytics aggregates.
 */
export type PortfolioMaterializedAnnualPerformanceRow = {
  endValue: string | null;
  endValuedAt: string | null;
  gainLossAmount: string | null;
  label: string;
  method: PortfolioAnnualPerformanceMethod;
  netCashContributionsAmount: string;
  performanceNeutralizedFlowsAmount: string;
  performanceRate: number | null;
  startValue: string | null;
  startValuedAt: string | null;
  status: PortfolioAnnualPerformanceStatus;
  usesCarriedEndValue: boolean;
  usesCarriedStartValue: boolean;
  year: number;
};

/**
 * JSON payload stored in account/profile analytics aggregates.
 */
export type PortfolioMaterializedAnnualPerformance = {
  method: PortfolioAnnualPerformanceMethod;
  rows: PortfolioMaterializedAnnualPerformanceRow[];
};

type PortfolioAnnualPerformanceOptions = {
  asOf?: Date;
  flowKindResolver?: PortfolioAnnualPerformanceFlowKindResolver;
  netCashContributionFlowKindResolver?: PortfolioAnnualPerformanceFlowKindResolver;
  scope?: 'account' | 'portfolio';
};

export type PortfolioAnnualPerformanceFlowKind = 'contribution' | 'withdrawal';

export type PortfolioAnnualPerformanceFlowKindResolver = (
  transaction: Pick<PortfolioTransactionSummary, 'kind'>,
) => PortfolioAnnualPerformanceFlowKind | null;

type AnnualPerformanceAnchor = {
  point: PortfolioAnnualPerformanceTimelinePoint;
  usesCarriedValue: boolean;
  value: Decimal;
} | null;

/**
 * Calculates calendar-year gain/loss, cash contributions, neutralized flows,
 * and an estimated Modified Dietz performance.
 *
 * Consolidated portfolio inputs currently cannot reliably identify manual
 * cash transactions that are actually internal transfers between accounts.
 * Portfolio-scoped calculations treat position openings as external capital
 * added to tracking so imported initial holdings do not inflate performance.
 * Callers should keep dashboard wording cautious until the transaction model
 * exposes first-class transfer semantics.
 *
 * @param timeline Dated total-value points sorted in any order.
 * @param transactions Cash and position transaction rows for the same scope.
 * @param options Calculation date and scope metadata.
 * @returns Calendar-year rows sorted from newest to oldest.
 */
export function calculatePortfolioAnnualPerformance(
  timeline: readonly PortfolioAnnualPerformanceTimelinePoint[],
  transactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'executedAt' | 'kind'
  >[],
  options: PortfolioAnnualPerformanceOptions = {},
): PortfolioAnnualPerformanceSummary[] {
  const asOf = options.asOf ?? new Date();
  const flowKindResolver = getAnnualPerformanceFlowKindResolver(options);
  const netCashContributionFlowKindResolver =
    options.netCashContributionFlowKindResolver ??
    getAccountAnnualPerformanceFlowKind;
  const sortedTimeline = [...timeline].sort(compareTimelinePointsAscending);
  const years = getAnnualPerformanceYears(sortedTimeline, transactions, asOf);

  return years
    .map((year) =>
      calculatePortfolioAnnualPerformanceForYear(
        sortedTimeline,
        transactions,
        year,
        asOf,
        flowKindResolver,
        netCashContributionFlowKindResolver,
      ),
    )
    .reverse();
}

/**
 * Calculates and serializes annual performance for aggregate persistence.
 *
 * @param timeline Dated total-value points sorted in any order.
 * @param transactions Cash and position transaction rows for the same scope.
 * @param options Calculation date and scope metadata.
 * @returns JSON-safe annual performance payload with an explicit method.
 */
export function calculatePortfolioMaterializedAnnualPerformance(
  timeline: readonly PortfolioAnnualPerformanceTimelinePoint[],
  transactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'executedAt' | 'kind'
  >[],
  options: PortfolioAnnualPerformanceOptions = {},
): PortfolioMaterializedAnnualPerformance {
  const annualPerformanceInput = selectPortfolioAnnualPerformanceInput(
    timeline,
    transactions,
    options,
  );
  const rows = calculatePortfolioAnnualPerformance(
    annualPerformanceInput.timeline,
    annualPerformanceInput.transactions,
    options,
  );

  return {
    method: getMaterializedAnnualPerformanceMethod(rows),
    rows: rows.map(serializeMaterializedAnnualPerformanceRow),
  };
}

/**
 * Verifies that a materialized annual performance payload contains the current
 * row contract required for safe display.
 *
 * @param annualPerformance Persisted annual performance payload.
 * @returns Whether every row exposes both calculation and display flow fields.
 */
export function isCompletePortfolioMaterializedAnnualPerformance(
  annualPerformance: PortfolioMaterializedAnnualPerformance | null | undefined,
): annualPerformance is PortfolioMaterializedAnnualPerformance {
  return (
    annualPerformance !== null &&
    annualPerformance !== undefined &&
    annualPerformance.rows.every(
      (row) =>
        typeof row.netCashContributionsAmount === 'string' &&
        typeof row.performanceNeutralizedFlowsAmount === 'string',
    )
  );
}

/**
 * Shapes a full timeline and ledger down to the boundary valuation anchors and
 * external cash flows needed by annual performance calculations.
 *
 * @param timeline Dated total-value points sorted in any order.
 * @param transactions Cash and position transaction rows for the same scope.
 * @param options Calculation date and scope metadata.
 * @returns Minimal annual-performance input preserving the existing rules.
 */
export function selectPortfolioAnnualPerformanceInput(
  timeline: readonly PortfolioAnnualPerformanceTimelinePoint[],
  transactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'executedAt' | 'kind'
  >[],
  options: PortfolioAnnualPerformanceOptions = {},
): PortfolioAnnualPerformanceInput {
  const asOf = options.asOf ?? new Date();
  const flowKindResolver = getAnnualPerformanceFlowKindResolver(options);
  const sortedTimeline = [...timeline].sort(compareTimelinePointsAscending);
  const years = getAnnualPerformanceYears(sortedTimeline, transactions, asOf);
  const currentYear = asOf.getUTCFullYear();
  const periods = years.map((year) => ({
    endKey: year === currentYear ? getDayKey(asOf) : `${year}-12-31`,
    startKey: `${year}-01-01`,
    year,
  }));
  const selectedTimelineByDate = new Map<
    string,
    PortfolioAnnualPerformanceTimelinePoint
  >();
  const selectedTransactions = transactions.filter((transaction) => {
    if (!flowKindResolver(transaction)) {
      return false;
    }

    return periods.some((period) =>
      isTransactionInAnnualPerformancePeriod(
        transaction,
        period.startKey,
        period.endKey,
      ),
    );
  });

  for (const period of periods) {
    const startAnchor = findAnnualPerformanceAnchor(
      sortedTimeline,
      period.startKey,
    );
    const endAnchor = findAnnualPerformanceAnchor(
      sortedTimeline,
      period.endKey,
    );

    if (startAnchor) {
      selectedTimelineByDate.set(
        getDayKey(startAnchor.point.valuedAt),
        startAnchor.point,
      );
    }

    if (endAnchor) {
      selectedTimelineByDate.set(
        getDayKey(endAnchor.point.valuedAt),
        endAnchor.point,
      );
    }
  }

  return {
    timeline: [...selectedTimelineByDate.values()],
    transactions: selectedTransactions,
  };
}

/**
 * Calculates annual performance for one position/support from its own
 * valuation snapshots and position-linked flows.
 *
 * @param portfolioPositionId Position/support identifier to isolate.
 * @param valuationSnapshots Account valuation snapshots.
 * @param transactions Account transactions.
 * @param options Calculation date metadata.
 * @returns Calendar-year rows sorted from newest to oldest.
 */
export function calculatePortfolioPositionAnnualPerformance(
  portfolioPositionId: string,
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  transactions: readonly PortfolioTransactionSummary[],
  options: Pick<PortfolioAnnualPerformanceOptions, 'asOf'> = {},
): PortfolioAnnualPerformanceSummary[] {
  const positionTimeline = valuationSnapshots
    .filter((snapshot) => snapshot.portfolioPositionId === portfolioPositionId)
    .map((snapshot) => ({
      totalValue: snapshot.value,
      valuedAt: snapshot.valuedAt,
    }));
  const positionTransactions = transactions.filter(
    (transaction) => transaction.portfolioPositionId === portfolioPositionId,
  );

  return calculatePortfolioAnnualPerformance(
    positionTimeline,
    positionTransactions,
    {
      ...options,
      flowKindResolver: getPositionAnnualPerformanceFlowKind,
    },
  );
}

function calculatePortfolioAnnualPerformanceForYear(
  sortedTimeline: readonly PortfolioAnnualPerformanceTimelinePoint[],
  transactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'executedAt' | 'kind'
  >[],
  year: number,
  asOf: Date,
  flowKindResolver: PortfolioAnnualPerformanceFlowKindResolver,
  netCashContributionFlowKindResolver: PortfolioAnnualPerformanceFlowKindResolver,
): PortfolioAnnualPerformanceSummary {
  const currentYear = asOf.getUTCFullYear();
  const yearStartKey = `${year}-01-01`;
  const yearEndKey = year === currentYear ? getDayKey(asOf) : `${year}-12-31`;
  const startAnchor = findAnnualPerformanceAnchor(sortedTimeline, yearStartKey);
  const endAnchor = findAnnualPerformanceAnchor(sortedTimeline, yearEndKey);
  const periodTransactions = transactions.filter((transaction) =>
    isTransactionInAnnualPerformancePeriod(
      transaction,
      yearStartKey,
      yearEndKey,
    ),
  );
  const performanceNeutralizedFlowsAmount =
    calculateAnnualPerformanceNetContributions(
      periodTransactions,
      flowKindResolver,
    );
  const netCashContributionsAmount = calculateAnnualPerformanceNetContributions(
    periodTransactions,
    netCashContributionFlowKindResolver,
  );

  if (!startAnchor) {
    return createUnavailableAnnualPerformanceSummary({
      endAnchor,
      label: getAnnualPerformanceYearLabel(year, currentYear),
      netCashContributionsAmount,
      performanceNeutralizedFlowsAmount,
      startAnchor,
      status: 'missing_start_value',
      year,
    });
  }

  if (!endAnchor) {
    return createUnavailableAnnualPerformanceSummary({
      endAnchor,
      label: getAnnualPerformanceYearLabel(year, currentYear),
      netCashContributionsAmount,
      performanceNeutralizedFlowsAmount,
      startAnchor,
      status: 'missing_end_value',
      year,
    });
  }

  const grossContributionsAmount = calculateAnnualPerformanceGrossContributions(
    periodTransactions,
    flowKindResolver,
  );
  const grossWithdrawalsAmount = calculateAnnualPerformanceGrossWithdrawals(
    periodTransactions,
    flowKindResolver,
  );
  const gainLossAmount = endAnchor.value
    .minus(startAnchor.value)
    .minus(grossContributionsAmount)
    .plus(grossWithdrawalsAmount);
  const performanceRateResult = calculateAnnualPerformanceModifiedDietz({
    endAnchor,
    periodTransactions,
    flowKindResolver,
    startAnchor,
    yearEndKey,
    yearStartKey,
  });

  return {
    endValue: endAnchor.value,
    endValuedAt: endAnchor.point.valuedAt,
    gainLossAmount,
    label: getAnnualPerformanceYearLabel(year, currentYear),
    method:
      performanceRateResult.status === 'complete'
        ? PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.modifiedDietz
        : PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.notComputable,
    netCashContributionsAmount,
    performanceNeutralizedFlowsAmount,
    performanceRate: performanceRateResult.performanceRate,
    startValue: startAnchor.value,
    startValuedAt: startAnchor.point.valuedAt,
    status: performanceRateResult.status,
    usesCarriedEndValue: endAnchor.usesCarriedValue,
    usesCarriedStartValue: startAnchor.usesCarriedValue,
    year,
  };
}

function createUnavailableAnnualPerformanceSummary({
  endAnchor,
  label,
  netCashContributionsAmount,
  performanceNeutralizedFlowsAmount,
  startAnchor,
  status,
  year,
}: {
  endAnchor: AnnualPerformanceAnchor;
  label: string;
  netCashContributionsAmount: Decimal;
  performanceNeutralizedFlowsAmount: Decimal;
  startAnchor: AnnualPerformanceAnchor;
  status: 'missing_end_value' | 'missing_start_value';
  year: number;
}): PortfolioAnnualPerformanceSummary {
  const endValue = endAnchor ? endAnchor.value : null;
  const endValuedAt = endAnchor ? endAnchor.point.valuedAt : null;
  const startValue = startAnchor ? startAnchor.value : null;
  const startValuedAt = startAnchor ? startAnchor.point.valuedAt : null;

  return {
    endValue,
    endValuedAt,
    gainLossAmount: null,
    label,
    method: PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.notComputable,
    netCashContributionsAmount,
    performanceNeutralizedFlowsAmount,
    performanceRate: null,
    startValue,
    startValuedAt,
    status,
    usesCarriedEndValue: endAnchor?.usesCarriedValue ?? false,
    usesCarriedStartValue: startAnchor?.usesCarriedValue ?? false,
    year,
  };
}

function getMaterializedAnnualPerformanceMethod(
  rows: readonly PortfolioAnnualPerformanceSummary[],
): PortfolioAnnualPerformanceMethod {
  return rows.some(
    (row) => row.method === PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.modifiedDietz,
  )
    ? PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.modifiedDietz
    : PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.notComputable;
}

function serializeMaterializedAnnualPerformanceRow(
  row: PortfolioAnnualPerformanceSummary,
): PortfolioMaterializedAnnualPerformanceRow {
  return {
    endValue: row.endValue?.toFixed(2) ?? null,
    endValuedAt: row.endValuedAt?.toISOString() ?? null,
    gainLossAmount: row.gainLossAmount?.toFixed(2) ?? null,
    label: row.label,
    method: row.method,
    netCashContributionsAmount: row.netCashContributionsAmount.toFixed(2),
    performanceNeutralizedFlowsAmount:
      row.performanceNeutralizedFlowsAmount.toFixed(2),
    performanceRate: row.performanceRate,
    startValue: row.startValue?.toFixed(2) ?? null,
    startValuedAt: row.startValuedAt?.toISOString() ?? null,
    status: row.status,
    usesCarriedEndValue: row.usesCarriedEndValue,
    usesCarriedStartValue: row.usesCarriedStartValue,
    year: row.year,
  };
}

function calculateAnnualPerformanceModifiedDietz({
  endAnchor,
  flowKindResolver,
  periodTransactions,
  startAnchor,
  yearEndKey,
  yearStartKey,
}: {
  endAnchor: NonNullable<AnnualPerformanceAnchor>;
  flowKindResolver: PortfolioAnnualPerformanceFlowKindResolver;
  periodTransactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'executedAt' | 'kind'
  >[];
  startAnchor: NonNullable<AnnualPerformanceAnchor>;
  yearEndKey: string;
  yearStartKey: string;
}): {
  performanceRate: number | null;
  status: PortfolioAnnualPerformanceStatus;
} {
  const periodLengthDays = getDaysBetweenDayKeys(yearStartKey, yearEndKey);

  if (periodLengthDays <= 0) {
    return {
      performanceRate: null,
      status: 'insufficient_performance_data',
    };
  }

  const weightedFlowAmount = periodTransactions.reduce((total, transaction) => {
    const flowKind = flowKindResolver(transaction);

    if (!flowKind) {
      return total;
    }

    const flowDayKey = getDayKey(transaction.executedAt);
    const remainingDays = Math.max(
      0,
      getDaysBetweenDayKeys(flowDayKey, yearEndKey),
    );
    const weight = new Decimal(remainingDays).div(periodLengthDays);
    const signedAmount =
      flowKind === 'contribution'
        ? new Decimal(transaction.amount)
        : new Decimal(transaction.amount).negated();

    return total.plus(signedAmount.times(weight));
  }, new Decimal(0));
  const denominator = startAnchor.value.plus(weightedFlowAmount);
  const grossContributionsAmount = calculateAnnualPerformanceGrossContributions(
    periodTransactions,
    flowKindResolver,
  );
  const grossWithdrawalsAmount = calculateAnnualPerformanceGrossWithdrawals(
    periodTransactions,
    flowKindResolver,
  );
  const gainLossAmount = endAnchor.value
    .minus(startAnchor.value)
    .minus(grossContributionsAmount)
    .plus(grossWithdrawalsAmount);

  if (denominator.lte(0)) {
    return {
      performanceRate: null,
      status: 'insufficient_performance_data',
    };
  }

  return {
    performanceRate: gainLossAmount.div(denominator).toNumber(),
    status: 'complete',
  };
}

function getAnnualPerformanceYears(
  sortedTimeline: readonly PortfolioAnnualPerformanceTimelinePoint[],
  transactions: readonly Pick<PortfolioTransactionSummary, 'executedAt'>[],
  asOf: Date,
) {
  const candidateYears = [
    ...sortedTimeline.map((point) => point.valuedAt.getUTCFullYear()),
    ...transactions.map((transaction) =>
      transaction.executedAt.getUTCFullYear(),
    ),
  ];

  if (candidateYears.length === 0) {
    return [];
  }

  const firstYear = Math.min(...candidateYears);
  const lastYear = Math.min(Math.max(...candidateYears), asOf.getUTCFullYear());
  const years: number[] = [];

  for (let year = firstYear; year <= lastYear; year += 1) {
    years.push(year);
  }

  return years;
}

function findAnnualPerformanceAnchor(
  sortedTimeline: readonly PortfolioAnnualPerformanceTimelinePoint[],
  dayKey: string,
): AnnualPerformanceAnchor {
  let anchorPoint: PortfolioAnnualPerformanceTimelinePoint | null = null;

  for (const point of sortedTimeline) {
    if (getDayKey(point.valuedAt) > dayKey) {
      break;
    }

    anchorPoint = point;
  }

  if (!anchorPoint) {
    return null;
  }

  return {
    point: anchorPoint,
    usesCarriedValue: getDayKey(anchorPoint.valuedAt) !== dayKey,
    value: new Decimal(anchorPoint.totalValue),
  };
}

function calculateAnnualPerformanceNetContributions(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
  flowKindResolver: PortfolioAnnualPerformanceFlowKindResolver,
) {
  return calculateAnnualPerformanceGrossContributions(
    transactions,
    flowKindResolver,
  ).minus(
    calculateAnnualPerformanceGrossWithdrawals(transactions, flowKindResolver),
  );
}

function calculateAnnualPerformanceGrossContributions(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
  flowKindResolver: PortfolioAnnualPerformanceFlowKindResolver,
) {
  return sumAnnualPerformanceTransactions(
    transactions,
    'contribution',
    flowKindResolver,
  );
}

function calculateAnnualPerformanceGrossWithdrawals(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
  flowKindResolver: PortfolioAnnualPerformanceFlowKindResolver,
) {
  return sumAnnualPerformanceTransactions(
    transactions,
    'withdrawal',
    flowKindResolver,
  );
}

function sumAnnualPerformanceTransactions(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
  flowKind: PortfolioAnnualPerformanceFlowKind,
  flowKindResolver: PortfolioAnnualPerformanceFlowKindResolver,
) {
  return transactions.reduce((total, transaction) => {
    if (flowKindResolver(transaction) !== flowKind) {
      return total;
    }

    return total.plus(transaction.amount);
  }, new Decimal(0));
}

function getAnnualPerformanceFlowKindResolver(
  options: PortfolioAnnualPerformanceOptions,
): PortfolioAnnualPerformanceFlowKindResolver {
  if (options.flowKindResolver) {
    return options.flowKindResolver;
  }

  return options.scope === 'portfolio'
    ? getPortfolioAnnualPerformanceFlowKind
    : getAccountAnnualPerformanceFlowKind;
}

/**
 * Returns the annual-performance external flow kind for one account transaction.
 *
 * @param accountKind Account wrapper that controls movement semantics.
 * @param transaction Transaction kind to classify.
 * @returns Contribution, withdrawal, or null when the row is investment return.
 */
export function getPortfolioAccountAnnualPerformanceFlowKind(
  accountKind: PortfolioAccountKind,
  transaction: Pick<PortfolioTransactionSummary, 'kind'>,
): PortfolioAnnualPerformanceFlowKind | null {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    return getPositionAnnualPerformanceFlowKind(transaction);
  }

  return getAccountAnnualPerformanceFlowKind(transaction);
}

function getPortfolioAnnualPerformanceFlowKind(
  transaction: Pick<PortfolioTransactionSummary, 'kind'>,
): PortfolioAnnualPerformanceFlowKind | null {
  if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening) {
    return 'contribution';
  }

  return getAccountAnnualPerformanceFlowKind(transaction);
}

function getAccountAnnualPerformanceFlowKind(
  transaction: Pick<PortfolioTransactionSummary, 'kind'>,
): PortfolioAnnualPerformanceFlowKind | null {
  if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit) {
    return 'contribution';
  }

  if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal) {
    return 'withdrawal';
  }

  return null;
}

function getPositionAnnualPerformanceFlowKind(
  transaction: Pick<PortfolioTransactionSummary, 'kind'>,
): PortfolioAnnualPerformanceFlowKind | null {
  if (isPositionIncreasingFlow(transaction.kind)) {
    return 'contribution';
  }

  if (isPositionDecreasingFlow(transaction.kind)) {
    return 'withdrawal';
  }

  if (transaction.kind === PORTFOLIO_TRANSACTION_KINDS.fee) {
    return 'contribution';
  }

  return null;
}

function isPositionIncreasingFlow(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn
  );
}

function isPositionDecreasingFlow(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut ||
    kind === PORTFOLIO_TRANSACTION_KINDS.dividend
  );
}

function isTransactionInAnnualPerformancePeriod(
  transaction: Pick<PortfolioTransactionSummary, 'executedAt'>,
  yearStartKey: string,
  yearEndKey: string,
) {
  const dayKey = getDayKey(transaction.executedAt);

  return yearStartKey <= dayKey && dayKey <= yearEndKey;
}

function getAnnualPerformanceYearLabel(year: number, currentYear: number) {
  return year === currentYear ? `${year} en cours` : String(year);
}

function compareTimelinePointsAscending(
  left: PortfolioAnnualPerformanceTimelinePoint,
  right: PortfolioAnnualPerformanceTimelinePoint,
) {
  return left.valuedAt.getTime() - right.valuedAt.getTime();
}

function getDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getDaysBetweenDayKeys(startDayKey: string, endDayKey: string) {
  const start = new Date(`${startDayKey}T00:00:00.000Z`).getTime();
  const end = new Date(`${endDayKey}T00:00:00.000Z`).getTime();

  return Math.round((end - start) / 86_400_000);
}
