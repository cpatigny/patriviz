import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_TAX_EXIT_MODES,
} from '@/lib/constants/portfolio';

import { parsePortfolioAccountTaxAssumptionsFormData } from './portfolio-tax-assumptions';

describe('parsePortfolioAccountTaxAssumptionsFormData', () => {
  it('parses valid fiscal assumptions', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('taxExitMode', PORTFOLIO_TAX_EXIT_MODES.capital);
    formData.set(
      'perContributionDeductibility',
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
    );

    expect(parsePortfolioAccountTaxAssumptionsFormData(formData)).toEqual({
      data: {
        accountId: 'account-1',
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      },
      ok: true,
    });
  });

  it('parses empty optional assumptions as null', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('taxExitMode', '');
    formData.set('perContributionDeductibility', '');

    expect(parsePortfolioAccountTaxAssumptionsFormData(formData)).toEqual({
      data: {
        accountId: 'account-1',
        perContributionDeductibility: null,
        taxExitMode: null,
      },
      ok: true,
    });
  });

  it('rejects missing or blank account ids', () => {
    expect(parsePortfolioAccountTaxAssumptionsFormData(new FormData())).toEqual(
      {
        code: 'INVALID_ACCOUNT_ID',
        ok: false,
      },
    );

    const formData = new FormData();
    formData.set('accountId', '   ');

    expect(parsePortfolioAccountTaxAssumptionsFormData(formData)).toEqual({
      code: 'INVALID_ACCOUNT_ID',
      ok: false,
    });
  });

  it('rejects unknown enum values independently', () => {
    const invalidTaxExitModeFormData = new FormData();
    invalidTaxExitModeFormData.set('accountId', 'account-1');
    invalidTaxExitModeFormData.set('taxExitMode', 'UNKNOWN');

    expect(
      parsePortfolioAccountTaxAssumptionsFormData(invalidTaxExitModeFormData),
    ).toEqual({
      code: 'INVALID_TAX_EXIT_MODE',
      ok: false,
    });

    const invalidDeductibilityFormData = new FormData();
    invalidDeductibilityFormData.set('accountId', 'account-1');
    invalidDeductibilityFormData.set('perContributionDeductibility', 'UNKNOWN');

    expect(
      parsePortfolioAccountTaxAssumptionsFormData(invalidDeductibilityFormData),
    ).toEqual({
      code: 'INVALID_PER_CONTRIBUTION_DEDUCTIBILITY',
      ok: false,
    });
  });
});
