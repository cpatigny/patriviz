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
 * One securities capital-loss carryforward bucket, usually tied to the tax year
 * in which the loss was realized.
 */
export type CapitalLossCarryforwardBucket = {
  amountCents: number;
  taxYear: number | null;
};

/**
 * Amount consumed from one yearly carryforward bucket.
 */
export type CapitalLossCarryforwardBucketAllocation = {
  allocatedCents: number;
  remainingCents: number;
  taxYear: number | null;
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
 * Allocation result for one taxable gain after consuming multiple yearly
 * carryforward buckets.
 */
export type CapitalLossCarryforwardsAllocation = {
  allocatedCents: number;
  allocations: CapitalLossCarryforwardBucketAllocation[];
  remainingBuckets: CapitalLossCarryforwardBucket[];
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
  return sumCapitalLossCarryforwardBuckets(
    getUsableCapitalLossCarryforwardBuckets(
      [
        {
          amountCents: profile.capitalLossCarryforwardCents,
          taxYear: profile.capitalLossCarryforwardTaxYear,
        },
      ],
      estimatedAt,
    ),
  );
}

/**
 * Filters and sorts yearly carryforward buckets that can still reduce gains on
 * the estimation date.
 *
 * @param buckets Candidate yearly carryforward buckets.
 * @param estimatedAt Date used to assess the ten-year carryforward window.
 * @returns Positive, unexpired buckets sorted by tax year.
 */
export function getUsableCapitalLossCarryforwardBuckets(
  buckets: readonly CapitalLossCarryforwardBucket[],
  estimatedAt: Date | undefined,
) {
  return buckets
    .filter(
      (bucket) =>
        bucket.amountCents > 0 &&
        !isCapitalLossCarryforwardExpired({
          estimatedAt,
          taxYear: bucket.taxYear,
        }),
    )
    .sort(compareCapitalLossCarryforwardBuckets);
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
  const allocation = allocateCapitalLossCarryforwards({
    buckets: [{ amountCents: input.availableCents, taxYear: null }],
    taxableGainCents: input.taxableGainCents,
  });

  return {
    allocatedCents: allocation.allocatedCents,
    remainingCents: sumCapitalLossCarryforwardBuckets(
      allocation.remainingBuckets,
    ),
    taxableGainAfterCarryforwardCents:
      allocation.taxableGainAfterCarryforwardCents,
  };
}

/**
 * Allocates yearly carryforward buckets to a positive taxable gain in ascending
 * tax-year order.
 *
 * @param input Yearly buckets and taxable gain in cents.
 * @returns Allocation details, remaining buckets, and gain after carryforward.
 */
export function allocateCapitalLossCarryforwards(input: {
  buckets: readonly CapitalLossCarryforwardBucket[];
  taxableGainCents: number;
}): CapitalLossCarryforwardsAllocation {
  let remainingTaxableGainCents = clampNonNegativeCents(input.taxableGainCents);
  let allocatedCents = 0;
  const allocations: CapitalLossCarryforwardBucketAllocation[] = [];
  const remainingBuckets: CapitalLossCarryforwardBucket[] = [];

  for (const bucket of [...input.buckets].sort(
    compareCapitalLossCarryforwardBuckets,
  )) {
    const amountCents = clampNonNegativeCents(bucket.amountCents);

    if (amountCents === 0) {
      continue;
    }

    const bucketAllocatedCents = Math.min(
      amountCents,
      remainingTaxableGainCents,
    );
    const bucketRemainingCents = amountCents - bucketAllocatedCents;

    if (bucketAllocatedCents > 0) {
      allocations.push({
        allocatedCents: bucketAllocatedCents,
        remainingCents: bucketRemainingCents,
        taxYear: bucket.taxYear,
      });
      allocatedCents += bucketAllocatedCents;
      remainingTaxableGainCents -= bucketAllocatedCents;
    }

    if (bucketRemainingCents > 0) {
      remainingBuckets.push({
        amountCents: bucketRemainingCents,
        taxYear: bucket.taxYear,
      });
    }
  }

  return {
    allocatedCents,
    allocations,
    remainingBuckets,
    taxableGainAfterCarryforwardCents: remainingTaxableGainCents,
  };
}

function compareCapitalLossCarryforwardBuckets(
  left: CapitalLossCarryforwardBucket,
  right: CapitalLossCarryforwardBucket,
) {
  if (left.taxYear === right.taxYear) {
    return 0;
  }

  if (left.taxYear === null) {
    return 1;
  }

  if (right.taxYear === null) {
    return -1;
  }

  return left.taxYear - right.taxYear;
}

function sumCapitalLossCarryforwardBuckets(
  buckets: readonly CapitalLossCarryforwardBucket[],
) {
  return buckets.reduce(
    (sum, bucket) => sum + clampNonNegativeCents(bucket.amountCents),
    0,
  );
}
