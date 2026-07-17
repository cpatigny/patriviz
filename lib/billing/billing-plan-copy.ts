/**
 * @fileoverview Shared user-facing billing plan descriptions and quota
 * summaries.
 */

import {
  BILLING_PLAN_QUOTAS,
  BILLING_PLANS,
  formatBillingLimitNumber,
  type BillingPlan,
} from './billing-plans';

export const BILLING_PLAN_DESCRIPTIONS = {
  [BILLING_PLANS.free]: 'Pour découvrir Patriviz avec un premier compte suivi.',
  [BILLING_PLANS.essential]:
    'Pour suivre plusieurs enveloppes patrimoniales dans une vue consolidée.',
  [BILLING_PLANS.pro]:
    'Pour les patrimoines étendus et les historiques denses.',
} as const satisfies Record<BillingPlan, string>;

export const BILLING_QUOTA_UPGRADE_PLAN_DESCRIPTIONS = {
  [BILLING_PLANS.essential]:
    'Pour suivre plusieurs enveloppes avec plus d’historique et les imports CSV.',
  [BILLING_PLANS.pro]:
    'Pour les patrimoines étendus, les historiques volumineux et les usages intensifs.',
} as const;

/**
 * Builds the shared quota feature bullets for a billing plan.
 *
 * @param plan Billing plan shown in a comparison surface.
 * @returns User-facing quota bullets for the plan.
 */
export function getBillingPlanFeatureList(plan: BillingPlan) {
  const quota = BILLING_PLAN_QUOTAS[plan];

  if (plan === BILLING_PLANS.free) {
    return [
      `${quota.portfolioAccountLimit} compte suivi`,
      `${quota.positionLimit} supports`,
      `${quota.transactionLimit} opérations`,
      `${quota.valuationLimit} valorisations`,
      `${quota.taxHistoryEntryLimit} données fiscales manuelles`,
      'Imports CSV non inclus',
    ];
  }

  return [
    `Jusqu’à ${formatBillingLimitNumber(quota.portfolioAccountLimit)} comptes suivis`,
    `Jusqu’à ${formatBillingLimitNumber(quota.positionLimit)} supports`,
    `Jusqu’à ${formatBillingLimitNumber(quota.transactionLimit)} opérations`,
    `Jusqu’à ${formatBillingLimitNumber(quota.valuationLimit)} valorisations`,
    `Jusqu’à ${formatBillingLimitNumber(quota.taxHistoryEntryLimit)} données fiscales manuelles`,
    'Imports CSV portefeuille et fiscaux inclus',
  ];
}
