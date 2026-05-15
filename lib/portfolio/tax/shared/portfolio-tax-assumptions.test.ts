import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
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
        perAnnuityStartAge: 64,
        perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        perDeductedContributionShareBps: null,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      }),
    ).toEqual({
      perAnnuityStartAge: null,
      perAnnuityType: null,
      perContributionDeductibility: null,
      perDeductedContributionShareBps: null,
      taxExitMode: null,
    });
  });

  it('clears unsupported assumptions for PER, PEE, and PERCO edge cases', () => {
    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.per, {
        perAnnuityStartAge: 64,
        perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
        perDeductedContributionShareBps: null,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
      }),
    ).toEqual({
      perAnnuityStartAge: null,
      perAnnuityType: null,
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
      perDeductedContributionShareBps: null,
      taxExitMode: null,
    });

    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.pee, {
        perAnnuityStartAge: 64,
        perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        perDeductedContributionShareBps: null,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      }),
    ).toEqual({
      perAnnuityStartAge: null,
      perAnnuityType: null,
      perContributionDeductibility: null,
      perDeductedContributionShareBps: null,
      taxExitMode: null,
    });

    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.perco, {
        perAnnuityStartAge: 64,
        perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
        perDeductedContributionShareBps: null,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      }),
    ).toEqual({
      perAnnuityStartAge: null,
      perAnnuityType: null,
      perContributionDeductibility: null,
      perDeductedContributionShareBps: null,
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
    });
  });

  it('keeps PER annuity assumptions only when annuity exit is selected', () => {
    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.per, {
        perAnnuityStartAge: 64,
        perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        perDeductedContributionShareBps: null,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      }),
    ).toEqual({
      perAnnuityStartAge: 64,
      perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      perDeductedContributionShareBps: null,
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
    });
  });

  it('keeps PER deducted contribution share only for mixed contributions', () => {
    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.per, {
        perAnnuityStartAge: null,
        perAnnuityType: null,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
        perDeductedContributionShareBps: 6250,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      }),
    ).toMatchObject({
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
      perDeductedContributionShareBps: 6250,
    });

    expect(
      normalizePortfolioAccountTaxAssumptions(PORTFOLIO_ACCOUNT_KINDS.per, {
        perAnnuityStartAge: null,
        perAnnuityType: null,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
        perDeductedContributionShareBps: 6250,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      }),
    ).toMatchObject({
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      perDeductedContributionShareBps: null,
    });
  });
});
