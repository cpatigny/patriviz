/**
 * @fileoverview Account-level fiscal assumption policies for tax estimates.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_TAX_EXIT_MODES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioTaxExitMode,
} from '@/lib/types/portfolio';

export const PORTFOLIO_PER_ANNUITY_START_AGE_LIMITS = {
  max: 120,
  min: 18,
} as const;

export const PERCENT_BASIS_POINTS = 10_000;
export const PORTFOLIO_PER_DEDUCTED_CONTRIBUTION_SHARE_BPS_LIMITS = {
  max: PERCENT_BASIS_POINTS,
  min: 0,
} as const;

export type PortfolioAccountTaxAssumptions = {
  perAnnuityStartAge: number | null;
  perAnnuityType: PortfolioPerAnnuityType | null;
  perContributionDeductibility: PortfolioPerContributionDeductibility | null;
  perDeductedContributionShareBps: number | null;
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
    perAnnuityStartAge: normalizePerAnnuityStartAge(accountKind, assumptions),
    perAnnuityType: normalizePerAnnuityType(accountKind, assumptions),
    perContributionDeductibility:
      assumptions.perContributionDeductibility &&
      support.perContributionDeductibilityModes.includes(
        assumptions.perContributionDeductibility,
      )
        ? assumptions.perContributionDeductibility
        : null,
    perDeductedContributionShareBps: normalizePerDeductedContributionShareBps(
      accountKind,
      assumptions,
    ),
    taxExitMode:
      assumptions.taxExitMode &&
      support.taxExitModes.includes(assumptions.taxExitMode)
        ? assumptions.taxExitMode
        : null,
  };
}

function normalizePerDeductedContributionShareBps(
  accountKind: PortfolioAccountKind,
  assumptions: PortfolioAccountTaxAssumptions,
) {
  if (
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.per ||
    assumptions.perContributionDeductibility !==
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown
  ) {
    return null;
  }

  return assumptions.perDeductedContributionShareBps;
}

/**
 * Checks whether a submitted PER annuity type is known.
 *
 * @param value Form value to test.
 * @returns True when the value is a persisted PER annuity type.
 */
export function isPortfolioPerAnnuityType(
  value: unknown,
): value is PortfolioPerAnnuityType {
  return Object.values(PORTFOLIO_PER_ANNUITY_TYPES).includes(
    value as PortfolioPerAnnuityType,
  );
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

function normalizePerAnnuityStartAge(
  accountKind: PortfolioAccountKind,
  assumptions: PortfolioAccountTaxAssumptions,
) {
  if (
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.per ||
    assumptions.taxExitMode !== PORTFOLIO_TAX_EXIT_MODES.annuity
  ) {
    return null;
  }

  return assumptions.perAnnuityStartAge;
}

function normalizePerAnnuityType(
  accountKind: PortfolioAccountKind,
  assumptions: PortfolioAccountTaxAssumptions,
) {
  if (
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.per ||
    assumptions.taxExitMode !== PORTFOLIO_TAX_EXIT_MODES.annuity ||
    !assumptions.perAnnuityType ||
    !isPortfolioPerAnnuityType(assumptions.perAnnuityType)
  ) {
    return null;
  }

  return assumptions.perAnnuityType;
}
