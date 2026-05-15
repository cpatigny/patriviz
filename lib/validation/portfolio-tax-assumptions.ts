/**
 * @fileoverview Validation helpers for account fiscal assumption forms.
 */

import {
  isPortfolioPerAnnuityType,
  isPortfolioPerContributionDeductibility,
  isPortfolioTaxExitMode,
  PORTFOLIO_PER_ANNUITY_START_AGE_LIMITS,
  PORTFOLIO_PER_DEDUCTED_CONTRIBUTION_SHARE_BPS_LIMITS,
} from '@/lib/portfolio/tax/shared/portfolio-tax-assumptions';
import type {
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioTaxExitMode,
} from '@/lib/types/portfolio';

export type ParsePortfolioAccountTaxAssumptionsFormDataResult =
  | {
      data: {
        accountId: string;
        perAnnuityStartAge: number | null;
        perAnnuityType: PortfolioPerAnnuityType | null;
        perContributionDeductibility: PortfolioPerContributionDeductibility | null;
        perDeductedContributionShareBps: number | null;
        taxExitMode: PortfolioTaxExitMode | null;
      };
      ok: true;
    }
  | {
      code:
        | 'INVALID_ACCOUNT_ID'
        | 'INVALID_PER_ANNUITY_START_AGE'
        | 'INVALID_PER_ANNUITY_TYPE'
        | 'INVALID_PER_CONTRIBUTION_DEDUCTIBILITY'
        | 'INVALID_PER_DEDUCTED_CONTRIBUTION_SHARE'
        | 'INVALID_TAX_EXIT_MODE';
      ok: false;
    };

/**
 * Parses account fiscal assumptions submitted from the account detail page.
 *
 * @param formData Raw browser form payload.
 * @returns Parsed assumptions or a stable validation error code.
 */
export function parsePortfolioAccountTaxAssumptionsFormData(
  formData: FormData,
): ParsePortfolioAccountTaxAssumptionsFormDataResult {
  const rawAccountId = formData.get('accountId');
  const rawTaxExitMode = formData.get('taxExitMode');
  const rawPerContributionDeductibility = formData.get(
    'perContributionDeductibility',
  );
  const rawPerAnnuityStartAge = formData.get('perAnnuityStartAge');
  const rawPerAnnuityType = formData.get('perAnnuityType');
  const rawPerDeductedContributionShare = formData.get(
    'perDeductedContributionShare',
  );

  if (typeof rawAccountId !== 'string' || rawAccountId.trim().length === 0) {
    return {
      code: 'INVALID_ACCOUNT_ID',
      ok: false,
    };
  }

  const parsedTaxExitMode = parseOptionalTaxExitMode(rawTaxExitMode);

  if (parsedTaxExitMode === undefined) {
    return {
      code: 'INVALID_TAX_EXIT_MODE',
      ok: false,
    };
  }

  const parsedPerContributionDeductibility =
    parseOptionalPerContributionDeductibility(rawPerContributionDeductibility);

  if (parsedPerContributionDeductibility === undefined) {
    return {
      code: 'INVALID_PER_CONTRIBUTION_DEDUCTIBILITY',
      ok: false,
    };
  }

  const parsedPerAnnuityType = parseOptionalPerAnnuityType(rawPerAnnuityType);

  if (parsedPerAnnuityType === undefined) {
    return {
      code: 'INVALID_PER_ANNUITY_TYPE',
      ok: false,
    };
  }

  const parsedPerAnnuityStartAge = parseOptionalPerAnnuityStartAge(
    rawPerAnnuityStartAge,
  );

  if (parsedPerAnnuityStartAge === undefined) {
    return {
      code: 'INVALID_PER_ANNUITY_START_AGE',
      ok: false,
    };
  }

  const parsedPerDeductedContributionShareBps =
    parseOptionalPerDeductedContributionShareBps(
      rawPerDeductedContributionShare,
    );

  if (parsedPerDeductedContributionShareBps === undefined) {
    return {
      code: 'INVALID_PER_DEDUCTED_CONTRIBUTION_SHARE',
      ok: false,
    };
  }

  return {
    data: {
      accountId: rawAccountId,
      perAnnuityStartAge: parsedPerAnnuityStartAge,
      perAnnuityType: parsedPerAnnuityType,
      perContributionDeductibility: parsedPerContributionDeductibility,
      perDeductedContributionShareBps: parsedPerDeductedContributionShareBps,
      taxExitMode: parsedTaxExitMode,
    },
    ok: true,
  };
}

function parseOptionalPerDeductedContributionShareBps(
  value: FormDataEntryValue | null,
) {
  if (value === null || value === '') {
    return null;
  }

  if (typeof value !== 'string' || !/^\d{1,3}([,.]\d{1,2})?$/.test(value)) {
    return undefined;
  }

  const parsedValue = Number(value.replace(',', '.'));

  if (
    !Number.isFinite(parsedValue) ||
    parsedValue <
      PORTFOLIO_PER_DEDUCTED_CONTRIBUTION_SHARE_BPS_LIMITS.min / 100 ||
    parsedValue > PORTFOLIO_PER_DEDUCTED_CONTRIBUTION_SHARE_BPS_LIMITS.max / 100
  ) {
    return undefined;
  }

  return Math.round(parsedValue * 100);
}

function parseOptionalPerAnnuityType(value: FormDataEntryValue | null) {
  if (value === null || value === '') {
    return null;
  }

  if (!isPortfolioPerAnnuityType(value)) {
    return undefined;
  }

  return value;
}

function parseOptionalPerAnnuityStartAge(value: FormDataEntryValue | null) {
  if (value === null || value === '') {
    return null;
  }

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return undefined;
  }

  const parsedValue = Number(value);

  if (
    !Number.isInteger(parsedValue) ||
    parsedValue < PORTFOLIO_PER_ANNUITY_START_AGE_LIMITS.min ||
    parsedValue > PORTFOLIO_PER_ANNUITY_START_AGE_LIMITS.max
  ) {
    return undefined;
  }

  return parsedValue;
}

function parseOptionalTaxExitMode(value: FormDataEntryValue | null) {
  if (value === null || value === '') {
    return null;
  }

  if (!isPortfolioTaxExitMode(value)) {
    return undefined;
  }

  return value;
}

function parseOptionalPerContributionDeductibility(
  value: FormDataEntryValue | null,
) {
  if (value === null || value === '') {
    return null;
  }

  if (!isPortfolioPerContributionDeductibility(value)) {
    return undefined;
  }

  return value;
}
