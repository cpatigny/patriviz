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

export type TaxHouseholdStatus =
  (typeof TAX_HOUSEHOLD_STATUSES)[keyof typeof TAX_HOUSEHOLD_STATUSES];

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
