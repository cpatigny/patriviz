/**
 * @fileoverview Validation helpers for account fiscal assumption forms.
 */

import {
  isPortfolioPerContributionDeductibility,
  isPortfolioTaxExitMode,
} from '@/lib/portfolio/portfolio-tax-assumptions';
import type {
  PortfolioPerContributionDeductibility,
  PortfolioTaxExitMode,
} from '@/lib/types/portfolio';

export type ParsePortfolioAccountTaxAssumptionsFormDataResult =
  | {
      data: {
        accountId: string;
        perContributionDeductibility: PortfolioPerContributionDeductibility | null;
        taxExitMode: PortfolioTaxExitMode | null;
      };
      ok: true;
    }
  | {
      code:
        | 'INVALID_ACCOUNT_ID'
        | 'INVALID_PER_CONTRIBUTION_DEDUCTIBILITY'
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

  return {
    data: {
      accountId: rawAccountId,
      perContributionDeductibility: parsedPerContributionDeductibility,
      taxExitMode: parsedTaxExitMode,
    },
    ok: true,
  };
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
