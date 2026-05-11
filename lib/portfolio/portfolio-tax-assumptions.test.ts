import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_TAX_EXIT_MODES,
} from '@/lib/constants/portfolio';

import {
  getPortfolioAccountTaxAssumptionSupport,
  normalizePortfolioAccountTaxAssumptions,
  supportsPortfolioAccountTaxAssumptions,
} from './portfolio-tax-assumptions';

describe('portfolio tax assumptions', () => {
  it('supports PER exit mode and contribution deductibility assumptions', () => {
    expect(
      getPortfolioAccountTaxAssumptionSupport(PORTFOLIO_ACCOUNT_KINDS.per),
    ).toEqual({
      perContributionDeductibilityModes: [
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
      ],
      taxExitModes: [
        PORTFOLIO_TAX_EXIT_MODES.capital,
        PORTFOLIO_TAX_EXIT_MODES.annuity,
      ],
    });
  });

  it('supports only standard and early release assumptions for PEE', () => {
    expect(
      getPortfolioAccountTaxAssumptionSupport(PORTFOLIO_ACCOUNT_KINDS.pee),
    ).toEqual({
      perContributionDeductibilityModes: [],
      taxExitModes: [
        PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
        PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
      ],
    });
  });

  it('supports capital, annuity, and early release assumptions for PERCO', () => {
    expect(
      getPortfolioAccountTaxAssumptionSupport(PORTFOLIO_ACCOUNT_KINDS.perco),
    ).toEqual({
      perContributionDeductibilityModes: [],
      taxExitModes: [
        PORTFOLIO_TAX_EXIT_MODES.capital,
        PORTFOLIO_TAX_EXIT_MODES.annuity,
        PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
      ],
    });
  });

  it('does not expose fiscal assumptions for regular investment accounts', () => {
    expect(
      supportsPortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.pea),
    ).toBe(false);
    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.pea, {
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      }),
    ).toEqual({
      perContributionDeductibility: null,
      taxExitMode: null,
    });
  });

  it('clears unsupported assumptions for PER, PEE, and PERCO edge cases', () => {
    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.per, {
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
      }),
    ).toEqual({
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
      taxExitMode: null,
    });

    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.pee, {
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      }),
    ).toEqual({
      perContributionDeductibility: null,
      taxExitMode: null,
    });

    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.perco, {
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      }),
    ).toEqual({
      perContributionDeductibility: null,
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
    });
  });
});
