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

export type BillingPlanFeature = {
  included: boolean;
  label: string;
};

/**
 * Builds semantic comparison features for a billing plan.
 *
 * @param plan Billing plan shown in a comparison surface.
 * @returns User-facing labels with their inclusion state.
 */
export function getBillingPlanFeatures(
  plan: BillingPlan,
): readonly BillingPlanFeature[] {
  const quota = BILLING_PLAN_QUOTAS[plan];

  if (plan === BILLING_PLANS.free) {
    return [
      { included: true, label: `${quota.portfolioAccountLimit} compte suivi` },
      { included: true, label: `${quota.positionLimit} supports` },
      { included: true, label: `${quota.transactionLimit} opérations` },
      { included: true, label: `${quota.valuationLimit} valorisations` },
      {
        included: true,
        label: `${quota.taxHistoryEntryLimit} données fiscales manuelles`,
      },
      { included: false, label: 'Imports CSV' },
    ];
  }

  return [
    {
      included: true,
      label: `Jusqu’à ${formatBillingLimitNumber(quota.portfolioAccountLimit)} comptes suivis`,
    },
    {
      included: true,
      label: `Jusqu’à ${formatBillingLimitNumber(quota.positionLimit)} supports`,
    },
    {
      included: true,
      label: `Jusqu’à ${formatBillingLimitNumber(quota.transactionLimit)} opérations`,
    },
    {
      included: true,
      label: `Jusqu’à ${formatBillingLimitNumber(quota.valuationLimit)} valorisations`,
    },
    {
      included: true,
      label: `Jusqu’à ${formatBillingLimitNumber(quota.taxHistoryEntryLimit)} données fiscales manuelles`,
    },
    { included: true, label: 'Imports CSV portefeuille et fiscaux' },
  ];
}

/**
 * Builds the shared quota feature bullets for a billing plan.
 *
 * @param plan Billing plan shown in a comparison surface.
 * @returns User-facing quota bullets for the plan.
 */
export function getBillingPlanFeatureList(plan: BillingPlan) {
  return getBillingPlanFeatures(plan).map(({ included, label }) =>
    label.startsWith('Imports CSV')
      ? `${label} ${included ? 'inclus' : 'non inclus'}`
      : label,
  );
}
