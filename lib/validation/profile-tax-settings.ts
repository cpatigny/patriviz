/**
 * @fileoverview Validation helpers for profile tax settings forms.
 */

import {
  isTaxHouseholdStatus,
  type TaxHouseholdStatus,
} from '@/lib/auth/profile-tax-settings';

export type ParseProfileTaxSettingsFormDataResult =
  | {
      data: {
        taxHouseholdStatus: TaxHouseholdStatus | null;
      };
      ok: true;
    }
  | {
      code: 'INVALID_TAX_HOUSEHOLD_STATUS';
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

  if (rawTaxHouseholdStatus === null || rawTaxHouseholdStatus === '') {
    return {
      data: {
        taxHouseholdStatus: null,
      },
      ok: true,
    };
  }

  if (!isTaxHouseholdStatus(rawTaxHouseholdStatus)) {
    return {
      code: 'INVALID_TAX_HOUSEHOLD_STATUS',
      ok: false,
    };
  }

  return {
    data: {
      taxHouseholdStatus: rawTaxHouseholdStatus,
    },
    ok: true,
  };
}
