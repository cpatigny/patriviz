/**
 * @fileoverview Portfolio read-cache invalidation helpers.
 */

import type { ProfileSummary } from '@/lib/auth/profile';

import { CACHE_SCOPES } from './cache-keys';
import { invalidateCache } from './cache-runtime';
import {
  ACCOUNT_CACHE_NAMES,
  DASHBOARD_CACHE_NAMES,
  createAccountCacheParts,
  createDashboardKpiCacheParts,
  createDashboardProfileCacheParts,
} from './portfolio-cache';

/**
 * Invalidates dashboard cache entries for one profile.
 *
 * @param profile Profile whose portfolio dashboard reads changed.
 * @returns Number of Redis keys removed.
 */
export async function invalidateDashboardCachesForProfile(
  profile: ProfileSummary,
) {
  const deletedCounts = await Promise.all([
    invalidateCache({
      name: DASHBOARD_CACHE_NAMES.kpi,
      parts: createDashboardKpiCacheParts(profile),
      scope: CACHE_SCOPES.dashboard,
    }),
    invalidateCache({
      name: DASHBOARD_CACHE_NAMES.activity,
      parts: createDashboardProfileCacheParts(profile.id),
      scope: CACHE_SCOPES.dashboard,
    }),
    invalidateCache({
      name: DASHBOARD_CACHE_NAMES.allocation,
      parts: createDashboardProfileCacheParts(profile.id),
      scope: CACHE_SCOPES.dashboard,
    }),
    invalidateCache({
      name: DASHBOARD_CACHE_NAMES.compactAllocation,
      parts: createDashboardProfileCacheParts(profile.id),
      scope: CACHE_SCOPES.dashboard,
    }),
    invalidateCache({
      name: DASHBOARD_CACHE_NAMES.secondary,
      parts: createDashboardProfileCacheParts(profile.id),
      scope: CACHE_SCOPES.dashboard,
    }),
  ]);

  return sumDeletedCounts(deletedCounts);
}

/**
 * Invalidates account-scoped cache entries for one profile account.
 *
 * @param input Profile and account identifiers.
 * @returns Number of Redis keys removed.
 */
export async function invalidateAccountCachesForProfile(input: {
  accountId: string;
  profileId: string;
}) {
  const parts = createAccountCacheParts(input);
  const deletedCounts = await Promise.all([
    invalidateCache({
      name: ACCOUNT_CACHE_NAMES.valuationTimeline,
      parts,
      scope: CACHE_SCOPES.account,
    }),
    invalidateCache({
      name: ACCOUNT_CACHE_NAMES.investmentValueTimeline,
      parts,
      scope: CACHE_SCOPES.account,
    }),
  ]);

  return sumDeletedCounts(deletedCounts);
}

/**
 * Invalidates cached portfolio reads affected by one account mutation.
 *
 * @param input Profile and account identifiers for the changed account.
 * @returns Number of Redis keys removed.
 */
export async function invalidatePortfolioCachesForAccount(input: {
  accountId: string;
  profile: ProfileSummary;
}) {
  const deletedCounts = await Promise.all([
    invalidateDashboardCachesForProfile(input.profile),
    invalidateAccountCachesForProfile({
      accountId: input.accountId,
      profileId: input.profile.id,
    }),
  ]);

  return sumDeletedCounts(deletedCounts);
}

function sumDeletedCounts(counts: readonly number[]) {
  return counts.reduce((total, count) => total + count, 0);
}
