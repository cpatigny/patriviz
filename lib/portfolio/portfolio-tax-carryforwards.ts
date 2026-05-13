/**
 * @fileoverview Pure helpers for French securities capital-loss carryforwards.
 */

import { clampNonNegativeCents } from './portfolio-tax-money';

/**
 * Minimal profile fields needed to evaluate whether a securities capital-loss
 * carryforward can still reduce a taxable gain.
 */
export type CapitalLossCarryforwardProfile = {
  capitalLossCarryforwardCents: number;
  capitalLossCarryforwardTaxYear: number | null;
};

/**
 * Allocation result for one taxable gain after consuming an available
 * carryforward bucket.
 */
export type CapitalLossCarryforwardAllocation = {
  allocatedCents: number;
  remainingCents: number;
  taxableGainAfterCarryforwardCents: number;
};

/**
 * Returns whether a securities capital-loss carryforward is expired on the
 * given estimation date.
 *
 * @param input Carryforward tax year and estimation date.
 * @returns `true` when the carryforward tax year is more than ten years old.
 */
export function isCapitalLossCarryforwardExpired(input: {
  estimatedAt: Date | undefined;
  taxYear: number | null;
}) {
  if (!input.taxYear) {
    return false;
  }

  const estimateYear = (input.estimatedAt ?? new Date()).getFullYear();

  return estimateYear > input.taxYear + 10;
}

/**
 * Returns the usable carryforward amount after applying positivity and expiry
 * checks.
 *
 * @param profile Profile carryforward fields.
 * @param estimatedAt Date used to assess the ten-year carryforward window.
 * @returns Carryforward amount in cents that can be considered by estimates.
 */
export function getUsableCapitalLossCarryforwardCents(
  profile: CapitalLossCarryforwardProfile,
  estimatedAt: Date | undefined,
) {
  if (
    profile.capitalLossCarryforwardCents <= 0 ||
    isCapitalLossCarryforwardExpired({
      estimatedAt,
      taxYear: profile.capitalLossCarryforwardTaxYear,
    })
  ) {
    return 0;
  }

  return profile.capitalLossCarryforwardCents;
}

/**
 * Allocates an available carryforward amount to a positive taxable gain without
 * allowing negative taxable gains or negative remaining carryforward.
 *
 * @param input Available carryforward and taxable gain in cents.
 * @returns Allocation, remaining amount, and taxable gain after carryforward.
 */
export function allocateCapitalLossCarryforward(input: {
  availableCents: number;
  taxableGainCents: number;
}): CapitalLossCarryforwardAllocation {
  const availableCents = clampNonNegativeCents(input.availableCents);
  const taxableGainCents = clampNonNegativeCents(input.taxableGainCents);
  const allocatedCents = Math.min(availableCents, taxableGainCents);

  return {
    allocatedCents,
    remainingCents: availableCents - allocatedCents,
    taxableGainAfterCarryforwardCents: taxableGainCents - allocatedCents,
  };
}
