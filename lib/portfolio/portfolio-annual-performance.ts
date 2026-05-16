/**
 * @fileoverview Pure annual portfolio performance calculations.
 */

import Decimal from 'decimal.js';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

/**
 * Quality and calculability state for one annual performance row.
 */
export type PortfolioAnnualPerformanceStatus =
  | 'complete'
  | 'insufficient_performance_data'
  | 'missing_end_value'
  | 'missing_start_value';

/**
 * One calendar-year performance summary for an account or consolidated
 * portfolio.
 */
export type PortfolioAnnualPerformanceSummary = {
  endValue: Decimal | null;
  endValuedAt: Date | null;
  gainLossAmount: Decimal | null;
  label: string;
  netContributionsAmount: Decimal;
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

type PortfolioAnnualPerformanceOptions = {
  asOf?: Date;
  scope?: 'account' | 'portfolio';
};

type AnnualPerformanceAnchor = {
  point: PortfolioAnnualPerformanceTimelinePoint;
  usesCarriedValue: boolean;
  value: Decimal;
} | null;

/**
 * Calculates calendar-year gain/loss, net contributions, and an estimated
 * Modified Dietz performance.
 *
 * Consolidated portfolio inputs currently cannot reliably identify manual
 * cash transactions that are actually internal transfers between accounts.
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
  const sortedTimeline = [...timeline].sort(compareTimelinePointsAscending);
  const years = getAnnualPerformanceYears(sortedTimeline, transactions, asOf);

  return years
    .map((year) =>
      calculatePortfolioAnnualPerformanceForYear(
        sortedTimeline,
        transactions,
        year,
        asOf,
      ),
    )
    .reverse();
}

function calculatePortfolioAnnualPerformanceForYear(
  sortedTimeline: readonly PortfolioAnnualPerformanceTimelinePoint[],
  transactions: readonly Pick<
    PortfolioTransactionSummary,
    'amount' | 'executedAt' | 'kind'
  >[],
  year: number,
  asOf: Date,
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
  const netContributionsAmount =
    calculateAnnualPerformanceNetContributions(periodTransactions);

  if (!startAnchor) {
    return createUnavailableAnnualPerformanceSummary({
      endAnchor,
      label: getAnnualPerformanceYearLabel(year, currentYear),
      netContributionsAmount,
      startAnchor,
      status: 'missing_start_value',
      year,
    });
  }

  if (!endAnchor) {
    return createUnavailableAnnualPerformanceSummary({
      endAnchor,
      label: getAnnualPerformanceYearLabel(year, currentYear),
      netContributionsAmount,
      startAnchor,
      status: 'missing_end_value',
      year,
    });
  }

  const grossContributionsAmount =
    calculateAnnualPerformanceGrossContributions(periodTransactions);
  const grossWithdrawalsAmount =
    calculateAnnualPerformanceGrossWithdrawals(periodTransactions);
  const gainLossAmount = endAnchor.value
    .minus(startAnchor.value)
    .minus(grossContributionsAmount)
    .plus(grossWithdrawalsAmount);
  const performanceRateResult = calculateAnnualPerformanceModifiedDietz({
    endAnchor,
    periodTransactions,
    startAnchor,
    yearEndKey,
    yearStartKey,
  });

  return {
    endValue: endAnchor.value,
    endValuedAt: endAnchor.point.valuedAt,
    gainLossAmount,
    label: getAnnualPerformanceYearLabel(year, currentYear),
    netContributionsAmount,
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
  netContributionsAmount,
  startAnchor,
  status,
  year,
}: {
  endAnchor: AnnualPerformanceAnchor;
  label: string;
  netContributionsAmount: Decimal;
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
    netContributionsAmount,
    performanceRate: null,
    startValue,
    startValuedAt,
    status,
    usesCarriedEndValue: endAnchor?.usesCarriedValue ?? false,
    usesCarriedStartValue: startAnchor?.usesCarriedValue ?? false,
    year,
  };
}

function calculateAnnualPerformanceModifiedDietz({
  endAnchor,
  periodTransactions,
  startAnchor,
  yearEndKey,
  yearStartKey,
}: {
  endAnchor: NonNullable<AnnualPerformanceAnchor>;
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
    if (!isExternalCashFlow(transaction.kind)) {
      return total;
    }

    const flowDayKey = getDayKey(transaction.executedAt);
    const remainingDays = Math.max(
      0,
      getDaysBetweenDayKeys(flowDayKey, yearEndKey),
    );
    const weight = new Decimal(remainingDays).div(periodLengthDays);
    const signedAmount =
      transaction.kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit
        ? new Decimal(transaction.amount)
        : new Decimal(transaction.amount).negated();

    return total.plus(signedAmount.times(weight));
  }, new Decimal(0));
  const denominator = startAnchor.value.plus(weightedFlowAmount);
  const grossContributionsAmount =
    calculateAnnualPerformanceGrossContributions(periodTransactions);
  const grossWithdrawalsAmount =
    calculateAnnualPerformanceGrossWithdrawals(periodTransactions);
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

function isExternalCashFlow(kind: PortfolioTransactionSummary['kind']) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit ||
    kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal
  );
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
) {
  return calculateAnnualPerformanceGrossContributions(transactions).minus(
    calculateAnnualPerformanceGrossWithdrawals(transactions),
  );
}

function calculateAnnualPerformanceGrossContributions(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
) {
  return sumAnnualPerformanceTransactions(
    transactions,
    PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  );
}

function calculateAnnualPerformanceGrossWithdrawals(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
) {
  return sumAnnualPerformanceTransactions(
    transactions,
    PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
  );
}

function sumAnnualPerformanceTransactions(
  transactions: readonly Pick<PortfolioTransactionSummary, 'amount' | 'kind'>[],
  kind: PortfolioTransactionSummary['kind'],
) {
  return transactions.reduce((total, transaction) => {
    if (transaction.kind !== kind) {
      return total;
    }

    return total.plus(transaction.amount);
  }, new Decimal(0));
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
