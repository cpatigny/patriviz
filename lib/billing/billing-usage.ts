/**
 * @fileoverview Runtime helpers for reading billing entitlements and usage.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import { runQuotaWrite } from './quota-transaction';

import {
  BILLING_QUOTA_ERROR_MESSAGES,
  BILLING_SAFETY_CAP_ERROR_MESSAGES,
} from './billing-quota-messages';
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
  getPrivateAppEntitlements,
} from './billing-entitlements';
import { PORTFOLIO_SAFETY_CAPS } from './portfolio-safety-caps';

const BILLING_QUOTA_PROFILE_NOT_FOUND_MESSAGE = 'Profil introuvable.';

export type BillingQuotaCheckResult =
  | { ok: true }
  | { message: string; ok: false };

export type BillingQuotaCheckFailure = Extract<
  BillingQuotaCheckResult,
  { ok: false }
>;

/**
 * Runs one quota-checked mutation while holding the profile's quota lock.
 *
 * PostgreSQL's `FOR NO KEY UPDATE` serializes concurrent quota checks for the
 * same profile without blocking child-row inserts that only need a foreign-key
 * key-share lock on `Profile`.
 *
 * @param profileId Profile whose quota-sensitive write is about to run.
 * @param operation Quota check and write to run while concurrent profile writes
 * wait for a fresh usage count.
 * @returns The operation result, or a quota-style rejection when the profile no
 * longer exists.
 */
export async function withBillingQuotaLock<T>(
  profileId: string,
  operation: () => Promise<T>,
): Promise<T | BillingQuotaCheckFailure> {
  return runQuotaWrite(async (transaction) => {
    const locked = await lockProfileForQuotaCheck(transaction, profileId);

    if (!locked) {
      return {
        message: BILLING_QUOTA_PROFILE_NOT_FOUND_MESSAGE,
        ok: false,
      } satisfies BillingQuotaCheckFailure;
    }

    return operation();
  });
}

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
  const entitlements = getPrivateAppEntitlements();

  return {
    entitlements,
    subscription,
    usage,
  };
}

async function lockProfileForQuotaCheck(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  const rows = await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "Profile"
    WHERE "id" = ${profileId}
      AND "deletedAt" IS NULL
    FOR NO KEY UPDATE
  `;

  return Boolean(rows[0]);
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

  if (
    usage.portfolioAccountCount + 1 >
    PORTFOLIO_SAFETY_CAPS.portfolioAccounts
  ) {
    return {
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.portfolioAccounts,
      ok: false,
    };
  }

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
    usage.portfolioPositionCount + requestedCount >
    PORTFOLIO_SAFETY_CAPS.positions
  ) {
    return {
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.positions,
      ok: false,
    };
  }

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
    usage.portfolioTransactionCount + requestedCount >
    PORTFOLIO_SAFETY_CAPS.transactions
  ) {
    return {
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.transactions,
      ok: false,
    };
  }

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
    usage.taxHistoryEntryCount + requestedCount >
    PORTFOLIO_SAFETY_CAPS.taxHistoryEntries
  ) {
    return {
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.taxHistoryEntries,
      ok: false,
    };
  }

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

  if (
    usage.valuationCount + requestedCount >
    PORTFOLIO_SAFETY_CAPS.valuations
  ) {
    return {
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.valuations,
      ok: false,
    };
  }

  if (canCreateValuations(entitlements, usage.valuationCount, requestedCount)) {
    return { ok: true };
  }

  return {
    message: BILLING_QUOTA_ERROR_MESSAGES.valuations,
    ok: false,
  };
}
