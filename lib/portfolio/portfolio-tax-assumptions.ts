/**
 * @fileoverview Account-level fiscal assumption policies for tax estimates.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_TAX_EXIT_MODES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPerContributionDeductibility,
  PortfolioTaxExitMode,
} from '@/lib/types/portfolio';

export type PortfolioAccountTaxAssumptions = {
  perContributionDeductibility: PortfolioPerContributionDeductibility | null;
  taxExitMode: PortfolioTaxExitMode | null;
};

export type PortfolioAccountTaxAssumptionSupport = {
  perContributionDeductibilityModes: readonly PortfolioPerContributionDeductibility[];
  taxExitModes: readonly PortfolioTaxExitMode[];
};

const EMPTY_TAX_ASSUMPTION_SUPPORT: PortfolioAccountTaxAssumptionSupport = {
  perContributionDeductibilityModes: [],
  taxExitModes: [],
};

const TAX_ASSUMPTION_SUPPORT_BY_ACCOUNT_KIND = {
  [PORTFOLIO_ACCOUNT_KINDS.per]: {
    perContributionDeductibilityModes: [
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
    ],
    taxExitModes: [
      PORTFOLIO_TAX_EXIT_MODES.capital,
      PORTFOLIO_TAX_EXIT_MODES.annuity,
    ],
  },
  [PORTFOLIO_ACCOUNT_KINDS.pee]: {
    perContributionDeductibilityModes: [],
    taxExitModes: [
      PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
      PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
    ],
  },
  [PORTFOLIO_ACCOUNT_KINDS.perco]: {
    perContributionDeductibilityModes: [],
    taxExitModes: [
      PORTFOLIO_TAX_EXIT_MODES.capital,
      PORTFOLIO_TAX_EXIT_MODES.annuity,
      PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
    ],
  },
} as Partial<
  Record<PortfolioAccountKind, PortfolioAccountTaxAssumptionSupport>
>;

/**
 * Returns the fiscal assumptions applicable to one account kind.
 *
 * @param accountKind Portfolio account kind.
 * @returns Supported assumption values for that kind.
 */
export function getPortfolioAccountTaxAssumptionSupport(
  accountKind: PortfolioAccountKind,
): PortfolioAccountTaxAssumptionSupport {
  return (
    TAX_ASSUMPTION_SUPPORT_BY_ACCOUNT_KIND[accountKind] ??
    EMPTY_TAX_ASSUMPTION_SUPPORT
  );
}

/**
 * Tells whether an account kind exposes fiscal assumption inputs.
 *
 * @param accountKind Portfolio account kind.
 * @returns True when at least one fiscal assumption can be collected.
 */
export function supportsPortfolioAccountTaxAssumptions(
  accountKind: PortfolioAccountKind,
) {
  const support = getPortfolioAccountTaxAssumptionSupport(accountKind);

  return (
    support.taxExitModes.length > 0 ||
    support.perContributionDeductibilityModes.length > 0
  );
}

/**
 * Drops assumption values that are not meaningful for an account kind.
 *
 * @param accountKind Portfolio account kind receiving the assumptions.
 * @param assumptions Raw assumption values.
 * @returns Normalized values safe to persist for the account kind.
 */
export function normalizePortfolioAccountTaxAssumptions(
  accountKind: PortfolioAccountKind,
  assumptions: PortfolioAccountTaxAssumptions,
): PortfolioAccountTaxAssumptions {
  const support = getPortfolioAccountTaxAssumptionSupport(accountKind);

  return {
    perContributionDeductibility:
      assumptions.perContributionDeductibility &&
      support.perContributionDeductibilityModes.includes(
        assumptions.perContributionDeductibility,
      )
        ? assumptions.perContributionDeductibility
        : null,
    taxExitMode:
      assumptions.taxExitMode &&
      support.taxExitModes.includes(assumptions.taxExitMode)
        ? assumptions.taxExitMode
        : null,
  };
}

/**
 * Checks whether a submitted exit mode is a known fiscal assumption value.
 *
 * @param value Form value to test.
 * @returns True when the value is a persisted tax exit mode.
 */
export function isPortfolioTaxExitMode(
  value: unknown,
): value is PortfolioTaxExitMode {
  return Object.values(PORTFOLIO_TAX_EXIT_MODES).includes(
    value as PortfolioTaxExitMode,
  );
}

/**
 * Checks whether a submitted PER deductibility value is known.
 *
 * @param value Form value to test.
 * @returns True when the value is a persisted deductibility assumption.
 */
export function isPortfolioPerContributionDeductibility(
  value: unknown,
): value is PortfolioPerContributionDeductibility {
  return Object.values(PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES).includes(
    value as PortfolioPerContributionDeductibility,
  );
}
