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
        taxCapitalLossCarryforwardAmount: string | null;
        taxHouseholdStatus: TaxHouseholdStatus | null;
        taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
      };
      ok: true;
    }
  | {
      code:
        | 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD'
        | 'INVALID_TAX_HOUSEHOLD_STATUS'
        | 'INVALID_TAX_MARGINAL_INCOME_RATE';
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
  const parsedTaxCapitalLossCarryforwardAmount = parseOptionalMoneyAmount(
    formData.get('taxCapitalLossCarryforwardAmount'),
  );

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

  if (parsedTaxCapitalLossCarryforwardAmount === false) {
    return {
      code: 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD',
      ok: false,
    };
  }

  return {
    data: {
      taxCapitalLossCarryforwardAmount: parsedTaxCapitalLossCarryforwardAmount,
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

function parseOptionalMoneyAmount(rawValue: FormDataEntryValue | null) {
  if (rawValue === null) {
    return null;
  }

  if (typeof rawValue !== 'string') {
    return false;
  }

  const normalizedValue = rawValue.trim().replace(/\s/g, '').replace(',', '.');

  if (normalizedValue === '') {
    return null;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalizedValue)) {
    return false;
  }

  const [wholePart, decimalPart = ''] = normalizedValue.split('.');

  return `${wholePart}.${decimalPart.padEnd(2, '0')}`;
}
