import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_TAX_EXIT_MODES,
} from '@/lib/constants/portfolio';

import { parsePortfolioAccountTaxAssumptionsFormData } from './portfolio-tax-assumptions';

describe('parsePortfolioAccountTaxAssumptionsFormData', () => {
  it('parses valid fiscal assumptions', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('taxExitMode', PORTFOLIO_TAX_EXIT_MODES.capital);
    formData.set('perAnnuityStartAge', '64');
    formData.set('perAnnuityType', PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity);
    formData.set(
      'perContributionDeductibility',
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
    );
    formData.set('perDeductedContributionShare', '62.5');

    expect(parsePortfolioAccountTaxAssumptionsFormData(formData)).toEqual({
      data: {
        accountId: 'account-1',
        perAnnuityStartAge: 64,
        perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        perDeductedContributionShareBps: 6250,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      },
      ok: true,
    });
  });

  it('parses empty optional assumptions as null', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('taxExitMode', '');
    formData.set('perAnnuityStartAge', '');
    formData.set('perAnnuityType', '');
    formData.set('perContributionDeductibility', '');
    formData.set('perDeductedContributionShare', '');

    expect(parsePortfolioAccountTaxAssumptionsFormData(formData)).toEqual({
      data: {
        accountId: 'account-1',
        perAnnuityStartAge: null,
        perAnnuityType: null,
        perContributionDeductibility: null,
        perDeductedContributionShareBps: null,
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

    const invalidAnnuityTypeFormData = new FormData();
    invalidAnnuityTypeFormData.set('accountId', 'account-1');
    invalidAnnuityTypeFormData.set('perAnnuityType', 'FIXED_TERM');

    expect(
      parsePortfolioAccountTaxAssumptionsFormData(invalidAnnuityTypeFormData),
    ).toEqual({
      code: 'INVALID_PER_ANNUITY_TYPE',
      ok: false,
    });

    const invalidAnnuityAgeFormData = new FormData();
    invalidAnnuityAgeFormData.set('accountId', 'account-1');
    invalidAnnuityAgeFormData.set('perAnnuityStartAge', '17');

    expect(
      parsePortfolioAccountTaxAssumptionsFormData(invalidAnnuityAgeFormData),
    ).toEqual({
      code: 'INVALID_PER_ANNUITY_START_AGE',
      ok: false,
    });

    const invalidDeductedShareFormData = new FormData();
    invalidDeductedShareFormData.set('accountId', 'account-1');
    invalidDeductedShareFormData.set('perDeductedContributionShare', '101');

    expect(
      parsePortfolioAccountTaxAssumptionsFormData(invalidDeductedShareFormData),
    ).toEqual({
      code: 'INVALID_PER_DEDUCTED_CONTRIBUTION_SHARE',
      ok: false,
    });
  });
});
