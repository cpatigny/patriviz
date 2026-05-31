/**
 * @fileoverview Runtime helpers for reading billing entitlements and usage.
 */

import 'server-only';

import { BILLING_QUOTA_ERROR_MESSAGES } from './billing-quota-messages';
import {
  countBillingQuotaUsage,
  findBillingSubscriptionByProfileId,
} from './billing-repository';
import {
  canCreatePortfolioAccount,
  canCreatePortfolioPositions,
  canCreatePortfolioTransactions,
  canCreateTaxHistoryEntries,
  canCreateValuations,
  getBillingEntitlements,
} from './billing-entitlements';

export type BillingQuotaCheckResult =
  | { ok: true }
  | { message: string; ok: false };

/**
 * Reads effective entitlements and quota usage for one profile.
 *
 * @param profileId Profile identifier.
 * @returns Local subscription-derived entitlements with current usage counts.
 */
export async function getProfileBillingUsage(profileId: string) {
  const [subscription, usage] = await Promise.all([
    findBillingSubscriptionByProfileId(profileId),
    countBillingQuotaUsage(profileId),
  ]);
  const entitlements = getBillingEntitlements(subscription);

  return {
    entitlements,
    subscription,
    usage,
  };
}

/**
 * Ensures a profile can use account-level portfolio CSV imports.
 *
 * @param profileId Profile identifier.
 * @returns Success or a user-facing plan-gating error.
 */
export async function assertCanUsePortfolioImports(
  profileId: string,
): Promise<BillingQuotaCheckResult> {
  const { entitlements } = await getProfileBillingUsage(profileId);

  if (entitlements.portfolioImportsIncluded) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.portfolioImports,
    ok: false,
  };
}

/**
 * Ensures a profile can use fiscal-history CSV imports.
 *
 * @param profileId Profile identifier.
 * @returns Success or a user-facing plan-gating error.
 */
export async function assertCanUseTaxImports(
  profileId: string,
): Promise<BillingQuotaCheckResult> {
  const { entitlements } = await getProfileBillingUsage(profileId);

  if (entitlements.taxImportsIncluded) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.taxImports,
    ok: false,
  };
}

/**
 * Ensures a profile can create one additional portfolio account.
 *
 * @param profileId Profile identifier.
 * @returns Success or a user-facing quota error.
 */
export async function assertCanCreatePortfolioAccount(
  profileId: string,
): Promise<BillingQuotaCheckResult> {
  const { entitlements, usage } = await getProfileBillingUsage(profileId);

  if (canCreatePortfolioAccount(entitlements, usage.portfolioAccountCount)) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.portfolioAccounts,
    ok: false,
  };
}

/**
 * Ensures a profile can create a batch of positions.
 *
 * @param profileId Profile identifier.
 * @param requestedCount Number of positions requested.
 * @returns Success or a user-facing quota error.
 */
export async function assertCanCreatePortfolioPositions(
  profileId: string,
  requestedCount: number,
): Promise<BillingQuotaCheckResult> {
  const { entitlements, usage } = await getProfileBillingUsage(profileId);

  if (
    canCreatePortfolioPositions(
      entitlements,
      usage.portfolioPositionCount,
      requestedCount,
    )
  ) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.positions,
    ok: false,
  };
}

/**
 * Ensures a profile can create a batch of portfolio transactions.
 *
 * @param profileId Profile identifier.
 * @param requestedCount Number of transaction rows requested.
 * @returns Success or a user-facing quota error.
 */
export async function assertCanCreatePortfolioTransactions(
  profileId: string,
  requestedCount: number,
): Promise<BillingQuotaCheckResult> {
  const { entitlements, usage } = await getProfileBillingUsage(profileId);

  if (
    canCreatePortfolioTransactions(
      entitlements,
      usage.portfolioTransactionCount,
      requestedCount,
    )
  ) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.transactions,
    ok: false,
  };
}

/**
 * Ensures a profile can create a batch of manual fiscal-history rows.
 *
 * @param profileId Profile identifier.
 * @param requestedCount Number of fiscal-history rows requested.
 * @returns Success or a user-facing quota error.
 */
export async function assertCanCreateTaxHistoryEntries(
  profileId: string,
  requestedCount: number,
): Promise<BillingQuotaCheckResult> {
  const { entitlements, usage } = await getProfileBillingUsage(profileId);

  if (
    canCreateTaxHistoryEntries(
      entitlements,
      usage.taxHistoryEntryCount,
      requestedCount,
    )
  ) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.taxHistoryEntries,
    ok: false,
  };
}

/**
 * Ensures a profile can create a batch of valuation snapshots.
 *
 * @param profileId Profile identifier.
 * @param requestedCount Number of valuation rows requested.
 * @returns Success or a user-facing quota error.
 */
export async function assertCanCreateValuations(
  profileId: string,
  requestedCount: number,
): Promise<BillingQuotaCheckResult> {
  const { entitlements, usage } = await getProfileBillingUsage(profileId);

  if (canCreateValuations(entitlements, usage.valuationCount, requestedCount)) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.valuations,
    ok: false,
  };
}
