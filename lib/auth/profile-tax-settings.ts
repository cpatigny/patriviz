/**
 * @fileoverview Profile-level tax settings helpers used by settings forms and
 * portfolio tax estimates.
 */

export const TAX_HOUSEHOLD_STATUSES = {
  couple: 'COUPLE',
  single: 'SINGLE',
} as const;

export const TAX_HOUSEHOLD_STATUS_LABELS = {
  [TAX_HOUSEHOLD_STATUSES.couple]: 'Couple marié ou pacsé',
  [TAX_HOUSEHOLD_STATUSES.single]: 'Personne seule',
} as const;

export const TAX_MARGINAL_INCOME_RATES = {
  rate0: 'RATE_0',
  rate11: 'RATE_11',
  rate30: 'RATE_30',
  rate41: 'RATE_41',
  rate45: 'RATE_45',
} as const;

export const TAX_MARGINAL_INCOME_RATE_LABELS = {
  [TAX_MARGINAL_INCOME_RATES.rate0]: '0 %',
  [TAX_MARGINAL_INCOME_RATES.rate11]: '11 %',
  [TAX_MARGINAL_INCOME_RATES.rate30]: '30 %',
  [TAX_MARGINAL_INCOME_RATES.rate41]: '41 %',
  [TAX_MARGINAL_INCOME_RATES.rate45]: '45 %',
} as const;

export const TAX_MARGINAL_INCOME_RATE_VALUES = {
  [TAX_MARGINAL_INCOME_RATES.rate0]: 0,
  [TAX_MARGINAL_INCOME_RATES.rate11]: 0.11,
  [TAX_MARGINAL_INCOME_RATES.rate30]: 0.3,
  [TAX_MARGINAL_INCOME_RATES.rate41]: 0.41,
  [TAX_MARGINAL_INCOME_RATES.rate45]: 0.45,
} as const;

export const TAX_MARGINAL_INCOME_RATE_BRACKETS_SOURCE = {
  accessedAt: '2026-05-11',
  label: 'BOFiP - Barème pour l’imposition sur les revenus 2025',
  url: 'https://bofip.impots.gouv.fr/bofip/2491-PGP.html/identifiant%3DBOI-IR-LIQ-20-10-20260407',
} as const;

export const TAX_MARGINAL_INCOME_RATE_BRACKETS = [
  {
    incomeRangeLabel: 'jusqu’à 11 600 € par part',
    label: TAX_MARGINAL_INCOME_RATE_LABELS.RATE_0,
    value: TAX_MARGINAL_INCOME_RATES.rate0,
  },
  {
    incomeRangeLabel: 'de 11 601 € à 29 579 € par part',
    label: TAX_MARGINAL_INCOME_RATE_LABELS.RATE_11,
    value: TAX_MARGINAL_INCOME_RATES.rate11,
  },
  {
    incomeRangeLabel: 'de 29 580 € à 84 577 € par part',
    label: TAX_MARGINAL_INCOME_RATE_LABELS.RATE_30,
    value: TAX_MARGINAL_INCOME_RATES.rate30,
  },
  {
    incomeRangeLabel: 'de 84 578 € à 181 917 € par part',
    label: TAX_MARGINAL_INCOME_RATE_LABELS.RATE_41,
    value: TAX_MARGINAL_INCOME_RATES.rate41,
  },
  {
    incomeRangeLabel: 'au-delà de 181 917 € par part',
    label: TAX_MARGINAL_INCOME_RATE_LABELS.RATE_45,
    value: TAX_MARGINAL_INCOME_RATES.rate45,
  },
] as const;

export type TaxHouseholdStatus =
  (typeof TAX_HOUSEHOLD_STATUSES)[keyof typeof TAX_HOUSEHOLD_STATUSES];

export type TaxMarginalIncomeRate =
  (typeof TAX_MARGINAL_INCOME_RATES)[keyof typeof TAX_MARGINAL_INCOME_RATES];

/**
 * Checks whether a raw value is a supported tax household status.
 *
 * @param value Raw value to validate.
 * @returns True when the value is a supported persisted status.
 */
export function isTaxHouseholdStatus(
  value: unknown,
): value is TaxHouseholdStatus {
  return (
    value === TAX_HOUSEHOLD_STATUSES.couple ||
    value === TAX_HOUSEHOLD_STATUSES.single
  );
}

/**
 * Checks whether a raw value is a supported marginal income tax rate.
 *
 * @param value Raw value to validate.
 * @returns True when the value is a supported persisted rate.
 */
export function isTaxMarginalIncomeRate(
  value: unknown,
): value is TaxMarginalIncomeRate {
  return (
    value === TAX_MARGINAL_INCOME_RATES.rate0 ||
    value === TAX_MARGINAL_INCOME_RATES.rate11 ||
    value === TAX_MARGINAL_INCOME_RATES.rate30 ||
    value === TAX_MARGINAL_INCOME_RATES.rate41 ||
    value === TAX_MARGINAL_INCOME_RATES.rate45
  );
}

/**
 * Returns the decimal rate associated with a persisted marginal rate setting.
 *
 * @param taxMarginalIncomeRate Persisted marginal income tax rate.
 * @returns Decimal rate used by the pure tax engine.
 */
export function getTaxMarginalIncomeRateValue(
  taxMarginalIncomeRate: TaxMarginalIncomeRate,
) {
  return TAX_MARGINAL_INCOME_RATE_VALUES[taxMarginalIncomeRate];
}

/**
 * Returns the display metadata associated with a persisted marginal tax rate.
 *
 * @param taxMarginalIncomeRate Persisted marginal income tax rate.
 * @returns Configured display bracket for the selected rate.
 */
export function getTaxMarginalIncomeRateBracket(
  taxMarginalIncomeRate: TaxMarginalIncomeRate,
) {
  return TAX_MARGINAL_INCOME_RATE_BRACKETS.find(
    (bracket) => bracket.value === taxMarginalIncomeRate,
  );
}
