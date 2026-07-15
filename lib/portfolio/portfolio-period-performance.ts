/**
 * @fileoverview Pure period-performance helpers shared by portfolio analytics
 * and public calculators.
 */

import Decimal from 'decimal.js';

const DAYS_PER_YEAR = 365;
const XIRR_MIN_RATE = -0.9999;
const XIRR_MAX_RATE = 1000;
const XIRR_MAX_ITERATIONS = 100;
const XIRR_TOLERANCE = 0.0000001;

/**
 * External flow kind for period performance calculations.
 */
export type PeriodPerformanceFlowKind = 'contribution' | 'withdrawal';

/**
 * One dated external flow for Modified Dietz calculations.
 */
export type ModifiedDietzFlow = {
  amount: Decimal.Value;
  date: Date;
  kind: PeriodPerformanceFlowKind;
};

/**
 * Result of a Modified Dietz period-performance calculation.
 */
export type ModifiedDietzResult =
  | {
      denominator: Decimal;
      gainLossAmount: Decimal;
      performanceRate: number;
      status: 'complete';
      weightedFlowAmount: Decimal;
    }
  | {
      denominator: Decimal | null;
      gainLossAmount: Decimal | null;
      performanceRate: null;
      status: 'insufficient_performance_data';
      weightedFlowAmount: Decimal | null;
    };

/**
 * Calculates a Modified Dietz performance over one explicit period.
 *
 * @param input Period boundaries, values, and dated external flows.
 * @returns Period performance or a non-calculable status.
 */
export function calculateModifiedDietzPerformance(input: {
  endDate: Date;
  endValue: Decimal.Value;
  flows: readonly ModifiedDietzFlow[];
  startDate: Date;
  startValue: Decimal.Value;
}): ModifiedDietzResult {
  const startDayKey = getUtcDayKey(input.startDate);
  const endDayKey = getUtcDayKey(input.endDate);
  const periodLengthDays = getDaysBetweenDayKeys(startDayKey, endDayKey);

  if (periodLengthDays <= 0) {
    return createUnavailableModifiedDietzResult();
  }

  const startValue = new Decimal(input.startValue);
  const endValue = new Decimal(input.endValue);
  const grossContributions = sumFlows(input.flows, 'contribution');
  const grossWithdrawals = sumFlows(input.flows, 'withdrawal');
  const gainLossAmount = endValue
    .minus(startValue)
    .minus(grossContributions)
    .plus(grossWithdrawals);
  const weightedFlowAmount = input.flows.reduce((total, flow) => {
    const flowDayKey = getUtcDayKey(flow.date);
    const remainingDays = Math.max(
      0,
      getDaysBetweenDayKeys(flowDayKey, endDayKey),
    );
    const weight = new Decimal(remainingDays).div(periodLengthDays);
    const signedAmount =
      flow.kind === 'contribution'
        ? new Decimal(flow.amount)
        : new Decimal(flow.amount).negated();

    return total.plus(signedAmount.times(weight));
  }, new Decimal(0));
  const denominator = startValue.plus(weightedFlowAmount);

  if (denominator.lte(0)) {
    return {
      denominator,
      gainLossAmount,
      performanceRate: null,
      status: 'insufficient_performance_data',
      weightedFlowAmount,
    };
  }

  return {
    denominator,
    gainLossAmount,
    performanceRate: gainLossAmount.div(denominator).toNumber(),
    status: 'complete',
    weightedFlowAmount,
  };
}

/**
 * One dated cash flow interpreted from the investor perspective.
 */
export type XirrCashFlow = {
  amount: number;
  date: Date;
};

/**
 * Result of an XIRR calculation.
 */
export type XirrResult =
  | {
      periodDays: number;
      status: 'available';
      value: number;
    }
  | {
      periodDays: number | null;
      status:
        | 'ambiguous_sign_changes'
        | 'insufficient_cash_flows'
        | 'no_sign_change'
        | 'not_convergent';
      value: null;
    };

/**
 * Calculates annualized XIRR from dated investor-perspective cash flows.
 *
 * @param cashFlows Dated cash flows where investments are negative and
 * recovered amounts are positive.
 * @returns Annualized rate or an explicit non-calculable status.
 */
export function calculateXirr(cashFlows: readonly XirrCashFlow[]): XirrResult {
  const filteredCashFlows = cashFlows
    .filter((cashFlow) => cashFlow.amount !== 0)
    .toSorted((left, right) => left.date.getTime() - right.date.getTime());
  const periodDays = getCashFlowPeriodDays(filteredCashFlows);

  if (filteredCashFlows.length < 2) {
    return { periodDays, status: 'insufficient_cash_flows', value: null };
  }

  if (
    !filteredCashFlows.some((cashFlow) => cashFlow.amount < 0) ||
    !filteredCashFlows.some((cashFlow) => cashFlow.amount > 0)
  ) {
    return { periodDays, status: 'no_sign_change', value: null };
  }

  if (countCashFlowSignChanges(filteredCashFlows) > 1) {
    return { periodDays, status: 'ambiguous_sign_changes', value: null };
  }

  const value = solveAnnualizedXirr(filteredCashFlows);

  if (value === null) {
    return { periodDays, status: 'not_convergent', value: null };
  }

  return { periodDays: periodDays ?? 0, status: 'available', value };
}

/**
 * One chronological TWR step around an external flow.
 */
export type TwrFlowStep = {
  endValue: number;
  flowAmount: number;
  flowKind: PeriodPerformanceFlowKind;
  startValue: number;
  valueAfterFlow?: number | null | undefined;
  valueBeforeFlow: number;
};

/**
 * Result of a TWR calculation from explicit valued steps.
 */
export type TwrResult =
  | {
      periodReturns: number[];
      status: 'available';
      value: number;
    }
  | {
      periodReturns: number[];
      status:
        | 'invalid_flow_value'
        | 'invalid_period_factor'
        | 'invalid_start_value'
        | 'missing_steps';
      value: null;
    };

/**
 * Calculates TWR by chaining explicitly valued chronological steps.
 *
 * @param input Initial value and valued flow steps.
 * @returns Chained time-weighted return or a non-calculable status.
 */
export function calculateTwrFromFlowSteps(input: {
  initialValue: number;
  steps: readonly TwrFlowStep[];
}): TwrResult {
  if (input.steps.length === 0) {
    return { periodReturns: [], status: 'missing_steps', value: null };
  }

  if (input.initialValue <= 0) {
    return { periodReturns: [], status: 'invalid_start_value', value: null };
  }

  let compoundedReturn = 1;
  let currentStartValue = input.initialValue;
  const periodReturns: number[] = [];

  for (const step of input.steps) {
    if (currentStartValue <= 0 || step.startValue <= 0) {
      return {
        periodReturns,
        status: 'invalid_start_value',
        value: null,
      };
    }

    if (Math.abs(step.startValue - currentStartValue) > 0.005) {
      return {
        periodReturns,
        status: 'invalid_flow_value',
        value: null,
      };
    }

    const preFlowFactor = step.valueBeforeFlow / currentStartValue;

    if (preFlowFactor < 0) {
      return {
        periodReturns,
        status: 'invalid_period_factor',
        value: null,
      };
    }

    periodReturns.push(preFlowFactor - 1);
    compoundedReturn *= preFlowFactor;

    const expectedAfterFlowValue = calculateValueAfterExternalFlow({
      amount: step.flowAmount,
      kind: step.flowKind,
      valueBeforeFlow: step.valueBeforeFlow,
    });
    const valueAfterFlow = step.valueAfterFlow ?? expectedAfterFlowValue;

    if (valueAfterFlow <= 0) {
      return {
        periodReturns,
        status: 'invalid_flow_value',
        value: null,
      };
    }

    const postFlowFactor = step.endValue / valueAfterFlow;

    if (postFlowFactor < 0) {
      return {
        periodReturns,
        status: 'invalid_period_factor',
        value: null,
      };
    }

    periodReturns.push(postFlowFactor - 1);
    compoundedReturn *= postFlowFactor;
    currentStartValue = step.endValue;
  }

  return {
    periodReturns,
    status: 'available',
    value: compoundedReturn - 1,
  };
}

/**
 * Calculates the portfolio value immediately after an external flow when no
 * market movement is assumed during the flow itself.
 *
 * @param input Flow type, amount, and value just before the flow.
 * @returns The deterministic value immediately after the flow.
 */
export function calculateValueAfterExternalFlow(input: {
  amount: number;
  kind: PeriodPerformanceFlowKind;
  valueBeforeFlow: number;
}) {
  return input.kind === 'contribution'
    ? input.valueBeforeFlow + input.amount
    : input.valueBeforeFlow - input.amount;
}

/**
 * Calculates a TWR from valuation periods where flows are assumed to happen at
 * the end of each valuation interval, matching the historical position helper.
 *
 * @param periods Valuation periods with start, end, and net flow.
 * @returns Chained TWR or a non-calculable status.
 */
export function calculateTwrFromValuationPeriods(
  periods: readonly { endValue: number; netFlow: number; startValue: number }[],
): TwrResult {
  if (periods.length === 0) {
    return { periodReturns: [], status: 'missing_steps', value: null };
  }

  let compoundedReturn = 1;
  const periodReturns: number[] = [];

  for (const period of periods) {
    if (period.startValue <= 0) {
      return { periodReturns, status: 'invalid_start_value', value: null };
    }

    const factor = (period.endValue - period.netFlow) / period.startValue;

    if (factor < 0) {
      return {
        periodReturns,
        status: 'invalid_period_factor',
        value: null,
      };
    }

    periodReturns.push(factor - 1);
    compoundedReturn *= factor;
  }

  return {
    periodReturns,
    status: 'available',
    value: compoundedReturn - 1,
  };
}

function createUnavailableModifiedDietzResult(): ModifiedDietzResult {
  return {
    denominator: null,
    gainLossAmount: null,
    performanceRate: null,
    status: 'insufficient_performance_data',
    weightedFlowAmount: null,
  };
}

function sumFlows(
  flows: readonly ModifiedDietzFlow[],
  kind: PeriodPerformanceFlowKind,
) {
  return flows.reduce((total, flow) => {
    if (flow.kind !== kind) {
      return total;
    }

    return total.plus(flow.amount);
  }, new Decimal(0));
}

function solveAnnualizedXirr(cashFlows: readonly XirrCashFlow[]) {
  const firstCashFlowDate = cashFlows[0]?.date;

  if (!firstCashFlowDate) {
    return null;
  }

  let lowRate = XIRR_MIN_RATE;
  let highRate = 1;
  let lowValue = calculateNetPresentValue(
    cashFlows,
    firstCashFlowDate,
    lowRate,
  );
  let highValue = calculateNetPresentValue(
    cashFlows,
    firstCashFlowDate,
    highRate,
  );

  while (lowValue * highValue > 0 && highRate < XIRR_MAX_RATE) {
    highRate *= 2;
    highValue = calculateNetPresentValue(
      cashFlows,
      firstCashFlowDate,
      highRate,
    );
  }

  if (lowValue * highValue > 0) {
    return null;
  }

  for (let index = 0; index < XIRR_MAX_ITERATIONS; index += 1) {
    const midRate = (lowRate + highRate) / 2;
    const midValue = calculateNetPresentValue(
      cashFlows,
      firstCashFlowDate,
      midRate,
    );

    if (Math.abs(midValue) < XIRR_TOLERANCE) {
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
  cashFlows: readonly XirrCashFlow[],
  firstCashFlowDate: Date,
  rate: number,
) {
  return cashFlows.reduce((total, cashFlow) => {
    const years =
      (cashFlow.date.getTime() - firstCashFlowDate.getTime()) /
      (DAYS_PER_YEAR * 24 * 60 * 60 * 1000);

    return total + cashFlow.amount / (1 + rate) ** years;
  }, 0);
}

function countCashFlowSignChanges(cashFlows: readonly XirrCashFlow[]) {
  let signChanges = 0;
  let previousSign: -1 | 1 | null = null;

  for (const cashFlow of cashFlows) {
    const sign = cashFlow.amount < 0 ? -1 : 1;

    if (previousSign !== null && sign !== previousSign) {
      signChanges += 1;
    }

    previousSign = sign;
  }

  return signChanges;
}

function getCashFlowPeriodDays(cashFlows: readonly XirrCashFlow[]) {
  const firstCashFlowDate = cashFlows[0]?.date;
  const lastCashFlowDate = cashFlows.at(-1)?.date;

  if (!firstCashFlowDate || !lastCashFlowDate) {
    return null;
  }

  return Math.round(
    (lastCashFlowDate.getTime() - firstCashFlowDate.getTime()) / 86_400_000,
  );
}

function getUtcDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getDaysBetweenDayKeys(startDayKey: string, endDayKey: string) {
  const start = new Date(`${startDayKey}T00:00:00.000Z`).getTime();
  const end = new Date(`${endDayKey}T00:00:00.000Z`).getTime();

  return Math.round((end - start) / 86_400_000);
}
