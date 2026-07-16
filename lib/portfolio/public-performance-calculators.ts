/**
 * @fileoverview Public calculator adapters around portfolio performance
 * helpers.
 */

import {
  calculateModifiedDietzPerformance,
  calculateTwrFromFlowSteps,
  calculateValueAfterExternalFlow,
  calculateXirr,
  type ModifiedDietzFlow,
  type PeriodPerformanceFlowKind,
  type TwrFlowStep,
  type XirrCashFlow,
} from './portfolio-period-performance';

export type PublicPeriodFlowKind = 'deposit' | 'withdrawal';

export type PublicPeriodFlow = {
  amount: number;
  date: Date;
  kind: PublicPeriodFlowKind;
};

export type PublicXirrFlowKind =
  | 'final_value'
  | 'income'
  | 'investment'
  | 'withdrawal';

export type PublicXirrFlow = {
  amount: number;
  date: Date;
  kind: PublicXirrFlowKind;
};

/**
 * Parses a French decimal amount string.
 *
 * @param value User-entered amount.
 * @returns Parsed number or null when invalid.
 */
export function parsePublicAmount(value: string) {
  const normalizedValue = value.trim().replace(/\s/g, '').replace(',', '.');

  if (!normalizedValue) {
    return null;
  }

  const parsedValue = Number(normalizedValue);

  return Number.isFinite(parsedValue) && parsedValue >= 0 ? parsedValue : null;
}

/**
 * Parses an ISO date input value as a UTC day.
 *
 * @param value User-entered date string.
 * @returns Date at UTC midnight or null when invalid.
 */
export function parsePublicDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Calculates public Modified Dietz period performance.
 *
 * @param input Public period values and user-facing deposits/withdrawals.
 * @returns Shared Modified Dietz result.
 */
export function calculatePublicModifiedDietz(input: {
  endDate: Date;
  endValue: number;
  flows: readonly PublicPeriodFlow[];
  startDate: Date;
  startValue: number;
}) {
  return calculateModifiedDietzPerformance({
    endDate: input.endDate,
    endValue: input.endValue,
    flows: input.flows.map(toModifiedDietzFlow),
    startDate: input.startDate,
    startValue: input.startValue,
  });
}

/**
 * Converts the global period-performance form into investor-perspective XIRR
 * cash flows.
 *
 * @param input Period values and user-facing deposits/withdrawals.
 * @returns Investor cash flows where invested money is negative.
 */
export function buildXirrCashFlowsFromPeriodForm(input: {
  endDate: Date;
  endValue: number;
  flows: readonly PublicPeriodFlow[];
  startDate: Date;
  startValue: number;
}): XirrCashFlow[] {
  return [
    { amount: -input.startValue, date: input.startDate },
    ...input.flows.map((flow) => ({
      amount: flow.kind === 'deposit' ? -flow.amount : flow.amount,
      date: flow.date,
    })),
    { amount: input.endValue, date: input.endDate },
  ];
}

/**
 * Converts the TRI-specific public form into investor-perspective XIRR cash
 * flows.
 *
 * @param flows User-facing investments and recovered amounts.
 * @returns Investor cash flows where investments are negative.
 */
export function buildXirrCashFlowsFromSpecializedForm(
  flows: readonly PublicXirrFlow[],
): XirrCashFlow[] {
  return flows.map((flow) => ({
    amount: flow.kind === 'investment' ? -flow.amount : flow.amount,
    date: flow.date,
  }));
}

/**
 * Calculates public XIRR from the global period form.
 *
 * @param input Period values and user-facing deposits/withdrawals.
 * @returns Shared XIRR result.
 */
export function calculatePublicXirrFromPeriodForm(input: {
  endDate: Date;
  endValue: number;
  flows: readonly PublicPeriodFlow[];
  startDate: Date;
  startValue: number;
}) {
  return calculateXirr(buildXirrCashFlowsFromPeriodForm(input));
}

/**
 * Calculates public XIRR from the TRI-specific form.
 *
 * @param flows User-facing investments, recovered amounts, and final value.
 * @returns Shared XIRR result.
 */
export function calculatePublicXirrFromSpecializedForm(
  flows: readonly PublicXirrFlow[],
) {
  return calculateXirr(buildXirrCashFlowsFromSpecializedForm(flows));
}

/**
 * Calculates public TWR from explicit chronological valuation steps.
 *
 * @param input Initial value and TWR flow steps.
 * @returns Shared TWR result.
 */
export function calculatePublicTwr(input: {
  initialValue: number;
  steps: readonly TwrFlowStep[];
}) {
  return calculateTwrFromFlowSteps(input);
}

export { calculateValueAfterExternalFlow };

function toModifiedDietzFlow(flow: PublicPeriodFlow): ModifiedDietzFlow {
  return {
    amount: flow.amount,
    date: flow.date,
    kind: toPeriodPerformanceFlowKind(flow.kind),
  };
}

function toPeriodPerformanceFlowKind(
  kind: PublicPeriodFlowKind,
): PeriodPerformanceFlowKind {
  return kind === 'deposit' ? 'contribution' : 'withdrawal';
}
