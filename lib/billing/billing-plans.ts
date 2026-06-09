/**
 * @fileoverview Billing plan, Stripe price allowlist, and public quota policy.
 */

import type { ServerEnv } from '@/lib/config/server-env';

import { PORTFOLIO_SAFETY_CAPS } from './portfolio-safety-caps';

export const BILLING_PLANS = {
  free: 'FREE',
  essential: 'ESSENTIAL',
  pro: 'PRO',
} as const;

export type BillingPlan = (typeof BILLING_PLANS)[keyof typeof BILLING_PLANS];

export type PaidBillingPlan = Exclude<BillingPlan, 'FREE'>;

export const PAID_BILLING_PLANS = [
  BILLING_PLANS.essential,
  BILLING_PLANS.pro,
] as const satisfies readonly PaidBillingPlan[];

export const BILLING_PLAN_LABELS = {
  [BILLING_PLANS.free]: 'Gratuit',
  [BILLING_PLANS.essential]: 'Essentiel',
  [BILLING_PLANS.pro]: 'Pro',
} as const satisfies Record<BillingPlan, string>;

export const BILLING_PLAN_MONTHLY_PRICES = {
  [BILLING_PLANS.free]: 0,
  [BILLING_PLANS.essential]: 6,
  [BILLING_PLANS.pro]: 9,
} as const satisfies Record<BillingPlan, number>;

const BILLING_LIMIT_NUMBER_FORMATTER = new Intl.NumberFormat('fr-FR');

export type BillingPlanQuota = {
  portfolioImportsIncluded: boolean;
  portfolioAccountLimit: number | null;
  positionLimit: number | null;
  taxHistoryEntryLimit: number | null;
  taxImportsIncluded: boolean;
  transactionLimit: number | null;
  valuationLimit: number | null;
};

export const BILLING_PLAN_QUOTAS = {
  [BILLING_PLANS.free]: {
    portfolioImportsIncluded: false,
    portfolioAccountLimit: 1,
    positionLimit: 10,
    taxHistoryEntryLimit: 100,
    taxImportsIncluded: false,
    transactionLimit: 50,
    valuationLimit: 10,
  },
  [BILLING_PLANS.essential]: {
    portfolioImportsIncluded: true,
    portfolioAccountLimit: 5,
    positionLimit: PORTFOLIO_SAFETY_CAPS.positions,
    taxHistoryEntryLimit: PORTFOLIO_SAFETY_CAPS.taxHistoryEntries,
    taxImportsIncluded: true,
    transactionLimit: PORTFOLIO_SAFETY_CAPS.transactions,
    valuationLimit: 500,
  },
  [BILLING_PLANS.pro]: {
    portfolioImportsIncluded: true,
    portfolioAccountLimit: PORTFOLIO_SAFETY_CAPS.portfolioAccounts,
    positionLimit: PORTFOLIO_SAFETY_CAPS.positions,
    taxHistoryEntryLimit: PORTFOLIO_SAFETY_CAPS.taxHistoryEntries,
    taxImportsIncluded: true,
    transactionLimit: PORTFOLIO_SAFETY_CAPS.transactions,
    valuationLimit: PORTFOLIO_SAFETY_CAPS.valuations,
  },
} as const satisfies Record<BillingPlan, BillingPlanQuota>;

/**
 * Returns the Stripe Price ID configured for a paid Patriviz plan.
 *
 * @param plan Paid billing plan selected by the user.
 * @param env Validated server environment.
 * @returns Stripe Price ID from the server-side allowlist.
 * @throws Error when the requested plan is not configured.
 */
export function getStripePriceIdForPlan(
  plan: PaidBillingPlan,
  env: Pick<ServerEnv, 'STRIPE_ESSENTIAL_PRICE_ID' | 'STRIPE_PRO_PRICE_ID'>,
) {
  const priceId =
    plan === BILLING_PLANS.essential
      ? env.STRIPE_ESSENTIAL_PRICE_ID
      : env.STRIPE_PRO_PRICE_ID;

  if (!priceId) {
    throw new Error(`Stripe price is not configured for plan ${plan}.`);
  }

  return priceId;
}

/**
 * Resolves one Stripe Price ID back to a Patriviz paid plan.
 *
 * @param priceId Stripe Price ID received from Stripe.
 * @param env Validated server environment.
 * @returns Matching paid plan, or `null` when the Price ID is not allowed.
 */
export function getPlanForStripePriceId(
  priceId: string | null | undefined,
  env: Pick<ServerEnv, 'STRIPE_ESSENTIAL_PRICE_ID' | 'STRIPE_PRO_PRICE_ID'>,
): PaidBillingPlan | null {
  if (!priceId) {
    return null;
  }

  if (priceId === env.STRIPE_ESSENTIAL_PRICE_ID) {
    return BILLING_PLANS.essential;
  }

  if (priceId === env.STRIPE_PRO_PRICE_ID) {
    return BILLING_PLANS.pro;
  }

  return null;
}

/**
 * Checks whether a string is a selectable paid plan enum accepted from clients.
 *
 * @param value Unknown client-provided value.
 * @returns True when the value can be used as a paid plan selector.
 */
export function isPaidBillingPlan(value: unknown): value is PaidBillingPlan {
  return value === BILLING_PLANS.essential || value === BILLING_PLANS.pro;
}

/**
 * Formats a billing quota number for user-facing French plan copy.
 *
 * @param limit Numeric quota or technical cap.
 * @returns Locale-formatted integer.
 */
export function formatBillingLimitNumber(limit: number) {
  return BILLING_LIMIT_NUMBER_FORMATTER.format(limit);
}
