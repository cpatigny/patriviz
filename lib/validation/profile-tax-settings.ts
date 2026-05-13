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
        taxCapitalLossCarryforwards: {
          amount: string;
          taxYear: number;
        }[];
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
  const parsedTaxCapitalLossCarryforwards =
    parseCapitalLossCarryforwardRows(formData);
  const profileSelectionErrorCode = getProfileSelectionErrorCode({
    rawTaxHouseholdStatus,
    rawTaxMarginalIncomeRate,
  });

  if (profileSelectionErrorCode) {
    return {
      code: profileSelectionErrorCode,
      ok: false,
    };
  }
  const carryforwardErrorCode = getCapitalLossCarryforwardErrorCode(
    parsedTaxCapitalLossCarryforwards,
  );

  if (carryforwardErrorCode) {
    return {
      code: carryforwardErrorCode,
      ok: false,
    };
  }
  const capitalLossCarryforwards = Array.isArray(
    parsedTaxCapitalLossCarryforwards,
  )
    ? parsedTaxCapitalLossCarryforwards
    : [];

  const firstCapitalLossCarryforward = capitalLossCarryforwards.at(0) ?? null;

  return {
    data: {
      taxCapitalLossCarryforwardAmount:
        firstCapitalLossCarryforward?.amount ?? null,
      taxCapitalLossCarryforwards: capitalLossCarryforwards,
      taxCapitalLossCarryforwardTaxYear:
        firstCapitalLossCarryforward?.taxYear ?? null,
      taxHouseholdStatus: normalizeOptionalTaxHouseholdStatus(
        rawTaxHouseholdStatus,
      ),
      taxMarginalIncomeRate: normalizeOptionalTaxMarginalIncomeRate(
        rawTaxMarginalIncomeRate,
      ),
    },
    ok: true,
  };
}

function normalizeOptionalTaxHouseholdStatus(
  rawValue: FormDataEntryValue | null,
): TaxHouseholdStatus | null {
  if (rawValue === null || rawValue === '') {
    return null;
  }

  return isTaxHouseholdStatus(rawValue) ? rawValue : null;
}

function normalizeOptionalTaxMarginalIncomeRate(
  rawValue: FormDataEntryValue | null,
): TaxMarginalIncomeRate | null {
  if (rawValue === null || rawValue === '') {
    return null;
  }

  return isTaxMarginalIncomeRate(rawValue) ? rawValue : null;
}

function getProfileSelectionErrorCode(input: {
  rawTaxHouseholdStatus: FormDataEntryValue | null;
  rawTaxMarginalIncomeRate: FormDataEntryValue | null;
}) {
  if (!isOptionalTaxHouseholdStatus(input.rawTaxHouseholdStatus)) {
    return 'INVALID_TAX_HOUSEHOLD_STATUS' as const;
  }

  if (!isOptionalTaxMarginalIncomeRate(input.rawTaxMarginalIncomeRate)) {
    return 'INVALID_TAX_MARGINAL_INCOME_RATE' as const;
  }

  return null;
}

function getCapitalLossCarryforwardErrorCode(
  parsedRows: ReturnType<typeof parseCapitalLossCarryforwardRows>,
) {
  if (parsedRows === 'invalid_amount') {
    return 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD' as const;
  }

  if (parsedRows === 'invalid_year') {
    return 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD_TAX_YEAR' as const;
  }

  return null;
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

function parseCapitalLossCarryforwardRows(formData: FormData) {
  const rowAmounts = formData.getAll('taxCapitalLossCarryforwardAmounts');
  const rowTaxYears = formData.getAll('taxCapitalLossCarryforwardTaxYears');

  if (rowAmounts.length === 0 && rowTaxYears.length === 0) {
    return parseLegacyCapitalLossCarryforwardRow(formData);
  }

  const rowCount = Math.max(rowAmounts.length, rowTaxYears.length);
  const rows: { amount: string; taxYear: number }[] = [];
  const seenTaxYears = new Set<number>();

  for (let index = 0; index < rowCount; index += 1) {
    const row = parseCapitalLossCarryforwardRow(
      rowAmounts[index] ?? null,
      rowTaxYears[index] ?? null,
    );

    if (row === null) {
      continue;
    }

    if (row === 'invalid_amount' || row === 'invalid_year') {
      return row;
    }

    if (seenTaxYears.has(row.taxYear)) {
      return 'invalid_year';
    }

    seenTaxYears.add(row.taxYear);
    rows.push(row);
  }

  return rows.sort((left, right) => left.taxYear - right.taxYear);
}

function parseCapitalLossCarryforwardRow(
  rawAmount: FormDataEntryValue | null,
  rawTaxYear: FormDataEntryValue | null,
) {
  const amount = parseOptionalMoneyAmount(rawAmount);
  const taxYear = parseOptionalTaxYear(rawTaxYear);

  if (amount === false) {
    return 'invalid_amount';
  }

  if (
    taxYear === false ||
    !isValidCapitalLossCarryforwardPair(amount, taxYear)
  ) {
    return 'invalid_year';
  }

  if (amount === null && taxYear === null) {
    return null;
  }

  if (amount === null || taxYear === null) {
    return 'invalid_year';
  }

  return { amount, taxYear };
}

function parseLegacyCapitalLossCarryforwardRow(formData: FormData) {
  const amount = parseOptionalMoneyAmount(
    formData.get('taxCapitalLossCarryforwardAmount'),
  );
  const taxYear = parseOptionalTaxYear(
    formData.get('taxCapitalLossCarryforwardTaxYear'),
  );

  if (amount === false) {
    return 'invalid_amount';
  }

  if (
    taxYear === false ||
    !isValidCapitalLossCarryforwardPair(amount, taxYear)
  ) {
    return 'invalid_year';
  }

  return amount && taxYear ? [{ amount, taxYear }] : [];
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
