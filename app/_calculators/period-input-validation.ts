/** @fileoverview Validates public period forms without silently discarding started flows. */

import {
  parsePublicAmount,
  parsePublicDate,
  type PublicPeriodFlow,
  type PublicPeriodFlowKind,
} from '@/lib/portfolio/public-performance-calculators';

type PeriodFormInput = {
  startDate: string;
  endDate: string;
  startValue: string;
  endValue: string;
  flows: readonly {
    id: string;
    amount: string;
    date: string;
    kind: PublicPeriodFlowKind;
  }[];
};

export type PeriodInputErrors = {
  startDate?: string | undefined;
  endDate?: string | undefined;
  startValue?: string | undefined;
  endValue?: string | undefined;
  flows: Record<
    string,
    { amount?: string | undefined; date?: string | undefined }
  >;
};

const AMOUNT_ERROR =
  'Saisissez un montant valide, positif ou nul (ex. : 1 000,50).';
const DATE_ERROR = 'Saisissez une date valide au format jj/mm/aaaa.';

/**
 * Parses period values and every started flow, retaining actionable field errors.
 *
 * @param input Raw values displayed by the period form or restored from a scenario.
 * @returns Parsed input only when all required values and started rows are valid.
 */
export function validatePeriodInput(input: PeriodFormInput) {
  const startDate = parsePublicDate(input.startDate);
  const endDate = parsePublicDate(input.endDate);
  const startValue = parsePublicAmount(input.startValue);
  const endValue = parsePublicAmount(input.endValue);
  const errors: PeriodInputErrors = {
    startDate: getDateError(input.startDate),
    endDate: getEndDateError(input.endDate, startDate, endDate),
    startValue: getAmountError(input.startValue),
    endValue: getAmountError(input.endValue),
    flows: {},
  };
  const flows = validateFlows(input.flows, startDate, endDate, errors);
  const parsedInput =
    startDate &&
    endDate &&
    startValue !== null &&
    endValue !== null &&
    !errors.endDate &&
    Object.keys(errors.flows).length === 0
      ? { startDate, endDate, startValue, endValue, flows }
      : null;
  return { errors, parsedInput };
}

/** Validates started rows; a row with neither date nor amount is an optional placeholder. */
function validateFlows(
  inputFlows: PeriodFormInput['flows'],
  startDate: Date | null,
  endDate: Date | null,
  errors: PeriodInputErrors,
) {
  const flows: PublicPeriodFlow[] = [];
  for (const flow of inputFlows) {
    if (!flow.date.trim() && !flow.amount.trim()) continue;
    const date = parsePublicDate(flow.date);
    const amount = parsePublicAmount(flow.amount);
    const dateError = getFlowDateError(date, startDate, endDate);
    if (dateError || amount === null) {
      errors.flows = {
        ...errors.flows,
        [flow.id]: {
          date: dateError,
          amount: amount === null ? AMOUNT_ERROR : undefined,
        },
      };
      continue;
    }
    if (date) flows.push({ date, amount, kind: flow.kind });
  }
  return flows;
}

function getDateError(value: string) {
  return value && !parsePublicDate(value) ? DATE_ERROR : undefined;
}

function getAmountError(value: string) {
  return value.trim() && parsePublicAmount(value) === null
    ? AMOUNT_ERROR
    : undefined;
}

function getEndDateError(
  value: string,
  startDate: Date | null,
  endDate: Date | null,
) {
  if (startDate && endDate && endDate <= startDate) {
    return 'La date de fin doit être postérieure à la date de début.';
  }
  return getDateError(value);
}

function getFlowDateError(
  date: Date | null,
  startDate: Date | null,
  endDate: Date | null,
) {
  if (!date) return DATE_ERROR;
  if ((startDate && date < startDate) || (endDate && date > endDate)) {
    return 'Choisissez une date comprise entre le début et la fin de la période.';
  }
  return undefined;
}
