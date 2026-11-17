/**
 * @fileoverview Billing entitlement policy derived from local subscription state.
 */

import {
  BILLING_PLAN_QUOTAS,
  BILLING_PLANS,
  type BillingPlan,
  type BillingPlanQuota,
} from './billing-plans';

export const BILLING_SUBSCRIPTION_STATUSES = {
  none: 'NONE',
  active: 'ACTIVE',
  trialing: 'TRIALING',
  pastDue: 'PAST_DUE',
  incomplete: 'INCOMPLETE',
  incompleteExpired: 'INCOMPLETE_EXPIRED',
  unpaid: 'UNPAID',
  canceled: 'CANCELED',
  paused: 'PAUSED',
} as const;

export type BillingSubscriptionStatus =
  (typeof BILLING_SUBSCRIPTION_STATUSES)[keyof typeof BILLING_SUBSCRIPTION_STATUSES];

export type BillingSubscriptionEntitlementInput = {
  plan: BillingPlan;
  subscriptionStatus: BillingSubscriptionStatus;
};

export type BillingEntitlements = BillingPlanQuota & {
  accessPlan: BillingPlan;
  hasPaidAccess: boolean;
  isPaymentPastDue: boolean;
};

/**
 * Grants invited users the former Pro capability set without paid access.
 * Historical Stripe entitlement logic remains available separately.
 *
 * @returns The private application's effective feature and safety limits.
 */
export function getPrivateAppEntitlements(): BillingEntitlements {
  return {
    accessPlan: BILLING_PLANS.pro,
    hasPaidAccess: false,
    isPaymentPastDue: false,
    ...BILLING_PLAN_QUOTAS[BILLING_PLANS.pro],
  };
}

const PAID_ACCESS_STATUSES = new Set<BillingSubscriptionStatus>([
  BILLING_SUBSCRIPTION_STATUSES.active,
  BILLING_SUBSCRIPTION_STATUSES.trialing,
  BILLING_SUBSCRIPTION_STATUSES.pastDue,
]);

/**
 * Computes local access from the stored billing plan and subscription status.
 *
 * @param subscription Local subscription row, or `null` for a free profile.
 * @returns Effective plan, paid access flag, warning state, and quotas.
 */
export function getBillingEntitlements(
  subscription: BillingSubscriptionEntitlementInput | null,
): BillingEntitlements {
  if (
    !subscription ||
    subscription.plan === BILLING_PLANS.free ||
    !PAID_ACCESS_STATUSES.has(subscription.subscriptionStatus)
  ) {
    return {
      accessPlan: BILLING_PLANS.free,
      hasPaidAccess: false,
      isPaymentPastDue: false,
      ...BILLING_PLAN_QUOTAS[BILLING_PLANS.free],
    };
  }

  return {
    accessPlan: subscription.plan,
    hasPaidAccess: true,
    isPaymentPastDue:
      subscription.subscriptionStatus === BILLING_SUBSCRIPTION_STATUSES.pastDue,
    ...BILLING_PLAN_QUOTAS[subscription.plan],
  };
}

/**
 * Checks whether one more portfolio account can be created.
 *
 * @param entitlements Effective billing entitlements.
 * @param currentAccountCount Number of accounts already owned by the profile.
 * @returns True when the account creation remains within quota.
 */
export function canCreatePortfolioAccount(
  entitlements: Pick<BillingEntitlements, 'portfolioAccountLimit'>,
  currentAccountCount: number,
) {
  return (
    entitlements.portfolioAccountLimit === null ||
    currentAccountCount < entitlements.portfolioAccountLimit
  );
}

/**
 * Checks whether a position batch can be added without exceeding quota.
 *
 * @param entitlements Effective billing entitlements.
 * @param currentPositionCount Number of existing positions.
 * @param requestedCount Number of new positions requested.
 * @returns True when the requested batch remains within quota.
 */
export function canCreatePortfolioPositions(
  entitlements: Pick<BillingEntitlements, 'positionLimit'>,
  currentPositionCount: number,
  requestedCount: number,
) {
  return canCreateQuotaBatch(
    entitlements.positionLimit,
    currentPositionCount,
    requestedCount,
  );
}

/**
 * Checks whether a transaction batch can be added without exceeding quota.
 *
 * @param entitlements Effective billing entitlements.
 * @param currentTransactionCount Number of existing transactions.
 * @param requestedCount Number of new transactions requested.
 * @returns True when the requested batch remains within quota.
 */
export function canCreatePortfolioTransactions(
  entitlements: Pick<BillingEntitlements, 'transactionLimit'>,
  currentTransactionCount: number,
  requestedCount: number,
) {
  return canCreateQuotaBatch(
    entitlements.transactionLimit,
    currentTransactionCount,
    requestedCount,
  );
}

/**
 * Checks whether fiscal-history rows can be added without exceeding quota.
 *
 * @param entitlements Effective billing entitlements.
 * @param currentTaxHistoryEntryCount Number of existing fiscal-history rows.
 * @param requestedCount Number of new fiscal-history rows requested.
 * @returns True when the requested rows remain within quota.
 */
export function canCreateTaxHistoryEntries(
  entitlements: Pick<BillingEntitlements, 'taxHistoryEntryLimit'>,
  currentTaxHistoryEntryCount: number,
  requestedCount: number,
) {
  return canCreateQuotaBatch(
    entitlements.taxHistoryEntryLimit,
    currentTaxHistoryEntryCount,
    requestedCount,
  );
}

/**
 * Checks whether a valuation batch can be added without exceeding quota.
 *
 * @param entitlements Effective billing entitlements.
 * @param currentValuationCount Number of existing valuation snapshots.
 * @param requestedCount Number of new valuation rows requested.
 * @returns True when the requested batch remains within quota.
 */
export function canCreateValuations(
  entitlements: Pick<BillingEntitlements, 'valuationLimit'>,
  currentValuationCount: number,
  requestedCount: number,
) {
  return canCreateQuotaBatch(
    entitlements.valuationLimit,
    currentValuationCount,
    requestedCount,
  );
}

function canCreateQuotaBatch(
  limit: number | null,
  currentCount: number,
  requestedCount: number,
) {
  return limit === null || currentCount + requestedCount <= limit;
}
