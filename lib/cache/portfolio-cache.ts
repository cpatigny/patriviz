/**
 * @fileoverview Shared Redis cache identifiers for authenticated portfolio reads.
 */

import type { ProfileSummary } from '@/lib/auth/profile';

/**
 * Dashboard cache entry names. Keep these centralized so readers and
 * invalidators cannot drift.
 */
export const DASHBOARD_CACHE_NAMES = {
  activity: 'activity',
  allocation: 'allocation',
  compactAllocation: 'compact-allocation',
  kpi: 'kpi',
  secondary: 'secondary',
} as const;

/**
 * Account-scoped cache entry names for deferred expensive reads.
 */
export const ACCOUNT_CACHE_NAMES = {
  investmentValueTimeline: 'investment-value-timeline',
  valuationTimeline: 'valuation-timeline',
} as const;

/**
 * Builds the cache-key material for dashboard KPI data, including tax settings
 * that affect the after-tax summaries.
 *
 * @param profile Authenticated profile whose dashboard data is cached.
 * @returns Stable key parts used before hashing.
 */
export function createDashboardKpiCacheParts(profile: ProfileSummary) {
  return [
    profile.id,
    profile.taxHouseholdStatus ?? 'tax-household-null',
    profile.taxMarginalIncomeRate ?? 'tax-rate-null',
    profile.taxCapitalLossCarryforwardAmount ?? 'carryforward-amount-null',
    String(
      profile.taxCapitalLossCarryforwardTaxYear ?? 'carryforward-year-null',
    ),
    JSON.stringify(profile.taxCapitalLossCarryforwards),
  ];
}

/**
 * Builds the cache-key material for non-tax dashboard aggregates.
 *
 * @param profileId Profile identifier.
 * @returns Stable key parts used before hashing.
 */
export function createDashboardProfileCacheParts(profileId: string) {
  return [profileId];
}

/**
 * Builds the cache-key material for account-scoped authenticated reads.
 *
 * @param input Profile and account identifiers.
 * @returns Stable key parts used before hashing.
 */
export function createAccountCacheParts(input: {
  accountId: string;
  profileId: string;
}) {
  return [input.profileId, input.accountId];
}
