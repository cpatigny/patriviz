/**
 * @fileoverview Validation helpers for profile tax settings forms.
 */

import {
  isTaxMarginalIncomeRate,
  isTaxHouseholdStatus,
  type TaxMarginalIncomeRate,
  type TaxHouseholdStatus,
} from '@/lib/auth/profile-tax-settings';

export type ParseProfileTaxSettingsFormDataResult =
  | {
      data: {
        taxHouseholdStatus: TaxHouseholdStatus | null;
        taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
      };
      ok: true;
    }
  | {
      code: 'INVALID_TAX_HOUSEHOLD_STATUS' | 'INVALID_TAX_MARGINAL_INCOME_RATE';
      ok: false;
    };

/**
 * Parses profile tax settings submitted by the settings page.
 *
 * @param formData Raw browser form payload.
 * @returns Parsed tax settings or a stable validation error code.
 */
export function parseProfileTaxSettingsFormData(
  formData: FormData,
): ParseProfileTaxSettingsFormDataResult {
  const rawTaxHouseholdStatus = formData.get('taxHouseholdStatus');
  const rawTaxMarginalIncomeRate = formData.get('taxMarginalIncomeRate');

  if (
    rawTaxHouseholdStatus !== null &&
    rawTaxHouseholdStatus !== '' &&
    !isTaxHouseholdStatus(rawTaxHouseholdStatus)
  ) {
    return {
      code: 'INVALID_TAX_HOUSEHOLD_STATUS',
      ok: false,
    };
  }

  if (
    rawTaxMarginalIncomeRate !== null &&
    rawTaxMarginalIncomeRate !== '' &&
    !isTaxMarginalIncomeRate(rawTaxMarginalIncomeRate)
  ) {
    return {
      code: 'INVALID_TAX_MARGINAL_INCOME_RATE',
      ok: false,
    };
  }

  return {
    data: {
      taxHouseholdStatus:
        rawTaxHouseholdStatus === null || rawTaxHouseholdStatus === ''
          ? null
          : rawTaxHouseholdStatus,
      taxMarginalIncomeRate:
        rawTaxMarginalIncomeRate === null || rawTaxMarginalIncomeRate === ''
          ? null
          : rawTaxMarginalIncomeRate,
    },
    ok: true,
  };
}
