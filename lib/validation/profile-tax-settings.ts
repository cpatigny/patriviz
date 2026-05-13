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
        taxCapitalLossCarryforwardTaxYear: number | null;
        taxHouseholdStatus: TaxHouseholdStatus | null;
        taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
      };
      ok: true;
    }
  | {
      code:
        | 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD'
        | 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD_TAX_YEAR'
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
  const parsedTaxCapitalLossCarryforwardTaxYear = parseOptionalTaxYear(
    formData.get('taxCapitalLossCarryforwardTaxYear'),
  );

  if (!isOptionalTaxHouseholdStatus(rawTaxHouseholdStatus)) {
    return {
      code: 'INVALID_TAX_HOUSEHOLD_STATUS',
      ok: false,
    };
  }

  if (!isOptionalTaxMarginalIncomeRate(rawTaxMarginalIncomeRate)) {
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

  if (
    parsedTaxCapitalLossCarryforwardTaxYear === false ||
    !isValidCapitalLossCarryforwardPair(
      parsedTaxCapitalLossCarryforwardAmount,
      parsedTaxCapitalLossCarryforwardTaxYear,
    )
  ) {
    return {
      code: 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD_TAX_YEAR',
      ok: false,
    };
  }

  return {
    data: {
      taxCapitalLossCarryforwardAmount: parsedTaxCapitalLossCarryforwardAmount,
      taxCapitalLossCarryforwardTaxYear:
        parsedTaxCapitalLossCarryforwardTaxYear,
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

function isValidCapitalLossCarryforwardPair(
  amount: string | null,
  taxYear: number | null,
) {
  return (
    (amount === null && taxYear === null) ||
    (amount !== null && taxYear !== null)
  );
}

function isOptionalTaxHouseholdStatus(rawValue: FormDataEntryValue | null) {
  return rawValue === null || rawValue === '' || isTaxHouseholdStatus(rawValue);
}

function isOptionalTaxMarginalIncomeRate(rawValue: FormDataEntryValue | null) {
  return (
    rawValue === null || rawValue === '' || isTaxMarginalIncomeRate(rawValue)
  );
}

function parseOptionalTaxYear(rawValue: FormDataEntryValue | null) {
  if (rawValue === null) {
    return null;
  }

  if (typeof rawValue !== 'string') {
    return false;
  }

  const normalizedValue = rawValue.trim();

  if (normalizedValue === '') {
    return null;
  }

  if (!/^\d{4}$/.test(normalizedValue)) {
    return false;
  }

  const taxYear = Number(normalizedValue);
  const currentYear = new Date().getFullYear();

  if (taxYear < 2000 || taxYear > currentYear) {
    return false;
  }

  return taxYear;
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
