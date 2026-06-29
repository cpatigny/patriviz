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

export const BILLING_INTERVALS = {
  annual: 'annual',
  monthly: 'monthly',
} as const;

export type BillingInterval =
  (typeof BILLING_INTERVALS)[keyof typeof BILLING_INTERVALS];

export const BILLING_PLAN_LABELS = {
  [BILLING_PLANS.free]: 'Gratuit',
  [BILLING_PLANS.essential]: 'Essentiel',
  [BILLING_PLANS.pro]: 'Pro',
} as const satisfies Record<BillingPlan, string>;

export const BILLING_PLAN_MONTHLY_PRICES = {
  [BILLING_PLANS.free]: 0,
  [BILLING_PLANS.essential]: 4.99,
  [BILLING_PLANS.pro]: 6.99,
} as const satisfies Record<BillingPlan, number>;

export const BILLING_PLAN_ANNUAL_PRICES = {
  [BILLING_PLANS.free]: 0,
  [BILLING_PLANS.essential]: 48,
  [BILLING_PLANS.pro]: 69,
} as const satisfies Record<BillingPlan, number>;

const BILLING_LIMIT_NUMBER_FORMATTER = new Intl.NumberFormat('fr-FR');
const BILLING_PRICE_NUMBER_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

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
    positionLimit: 500,
    taxHistoryEntryLimit: 1_000,
    taxImportsIncluded: true,
    transactionLimit: 5_000,
    valuationLimit: 10_000,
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
  env: Pick<
    ServerEnv,
    | 'STRIPE_ESSENTIAL_ANNUAL_PRICE_ID'
    | 'STRIPE_ESSENTIAL_PRICE_ID'
    | 'STRIPE_PRO_ANNUAL_PRICE_ID'
    | 'STRIPE_PRO_PRICE_ID'
  >,
  interval: BillingInterval = BILLING_INTERVALS.monthly,
) {
  const priceId = getConfiguredStripePriceId({ env, interval, plan });

  if (!priceId) {
    throw new Error(
      `Stripe price is not configured for plan ${plan} and interval ${interval}.`,
    );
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
  env: Pick<
    ServerEnv,
    | 'STRIPE_ESSENTIAL_ANNUAL_PRICE_ID'
    | 'STRIPE_ESSENTIAL_PRICE_ID'
    | 'STRIPE_PRO_ANNUAL_PRICE_ID'
    | 'STRIPE_PRO_PRICE_ID'
  >,
): PaidBillingPlan | null {
  if (!priceId) {
    return null;
  }

  if (
    priceId === env.STRIPE_ESSENTIAL_PRICE_ID ||
    priceId === env.STRIPE_ESSENTIAL_ANNUAL_PRICE_ID
  ) {
    return BILLING_PLANS.essential;
  }

  if (
    priceId === env.STRIPE_PRO_PRICE_ID ||
    priceId === env.STRIPE_PRO_ANNUAL_PRICE_ID
  ) {
    return BILLING_PLANS.pro;
  }

  return null;
}

/**
 * Resolves one Stripe Price ID back to a Patriviz billing interval.
 *
 * @param priceId Stripe Price ID received from Stripe.
 * @param env Validated server environment.
 * @returns Matching billing interval, or `null` when the Price ID is not allowed.
 */
export function getIntervalForStripePriceId(
  priceId: string | null | undefined,
  env: Pick<
    ServerEnv,
    | 'STRIPE_ESSENTIAL_ANNUAL_PRICE_ID'
    | 'STRIPE_ESSENTIAL_PRICE_ID'
    | 'STRIPE_PRO_ANNUAL_PRICE_ID'
    | 'STRIPE_PRO_PRICE_ID'
  >,
): BillingInterval | null {
  if (!priceId) {
    return null;
  }

  if (
    priceId === env.STRIPE_ESSENTIAL_ANNUAL_PRICE_ID ||
    priceId === env.STRIPE_PRO_ANNUAL_PRICE_ID
  ) {
    return BILLING_INTERVALS.annual;
  }

  if (
    priceId === env.STRIPE_ESSENTIAL_PRICE_ID ||
    priceId === env.STRIPE_PRO_PRICE_ID
  ) {
    return BILLING_INTERVALS.monthly;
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
 * Checks whether a client-provided value is an accepted billing interval.
 *
 * @param value Unknown client-provided value.
 * @returns True when the value can be used as a billing interval selector.
 */
export function isBillingInterval(value: unknown): value is BillingInterval {
  return (
    value === BILLING_INTERVALS.monthly || value === BILLING_INTERVALS.annual
  );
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

/**
 * Formats a plan price for user-facing French billing copy.
 *
 * @param price Numeric euro price.
 * @returns Locale-formatted euro amount without the currency symbol.
 */
export function formatBillingPrice(price: number) {
  return BILLING_PRICE_NUMBER_FORMATTER.format(price);
}

function getConfiguredStripePriceId({
  env,
  interval,
  plan,
}: {
  env: Pick<
    ServerEnv,
    | 'STRIPE_ESSENTIAL_ANNUAL_PRICE_ID'
    | 'STRIPE_ESSENTIAL_PRICE_ID'
    | 'STRIPE_PRO_ANNUAL_PRICE_ID'
    | 'STRIPE_PRO_PRICE_ID'
  >;
  interval: BillingInterval;
  plan: PaidBillingPlan;
}) {
  if (plan === BILLING_PLANS.essential) {
    return interval === BILLING_INTERVALS.annual
      ? env.STRIPE_ESSENTIAL_ANNUAL_PRICE_ID
      : env.STRIPE_ESSENTIAL_PRICE_ID;
  }

  return interval === BILLING_INTERVALS.annual
    ? env.STRIPE_PRO_ANNUAL_PRICE_ID
    : env.STRIPE_PRO_PRICE_ID;
}
