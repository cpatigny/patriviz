'use client';

import { CheckCircle2, CreditCard } from 'lucide-react';

import { ActionLink } from '@/components/ui/action';
import { CardLabel } from '@/components/ui/card-label';
import { DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  BILLING_INTERVALS,
  BILLING_PLAN_ANNUAL_PRICES,
  BILLING_PLAN_LABELS,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLAN_QUOTAS,
  BILLING_PLANS,
  formatBillingLimitNumber,
  formatBillingPrice,
  type BillingPlan,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { APP_ROUTES } from '@/lib/constants/routes';

export type BillingQuotaUpgradeReason =
  | 'portfolioAccounts'
  | 'portfolioImports'
  | 'positions'
  | 'taxHistoryEntries'
  | 'taxImports'
  | 'transactions'
  | 'valuations';

const BILLING_QUOTA_UPGRADE_COPY = {
  portfolioAccounts: {
    label: 'Limite du plan',
    title: 'Limite de comptes suivis atteinte',
  },
  portfolioImports: {
    label: 'Fonctionnalité payante',
    title: 'Importer un CSV',
  },
  positions: {
    label: 'Limite du plan',
    title: 'Limite de supports atteinte',
  },
  taxHistoryEntries: {
    label: 'Limite du plan',
    title: 'Limite de données fiscales atteinte',
  },
  taxImports: {
    label: 'Fonctionnalité payante',
    title: 'Importer un CSV fiscal',
  },
  transactions: {
    label: 'Limite du plan',
    title: 'Limite d’opérations atteinte',
  },
  valuations: {
    label: 'Limite du plan',
    title: 'Limite de valorisations atteinte',
  },
} as const satisfies Record<
  BillingQuotaUpgradeReason,
  {
    label: string;
    title: string;
  }
>;

const BILLING_QUOTA_UPGRADE_PLANS = [
  {
    description:
      'Pour suivre plusieurs enveloppes avec plus d’historique et les imports CSV.',
    features: [
      `${BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].portfolioAccountLimit} comptes suivis`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].positionLimit)} supports`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].transactionLimit)} opérations`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].valuationLimit)} valorisations`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].taxHistoryEntryLimit)} données fiscales manuelles`,
      'Imports CSV portefeuille et fiscaux inclus',
    ],
    plan: BILLING_PLANS.essential,
  },
  {
    description:
      'Pour les patrimoines étendus, les historiques volumineux et les usages intensifs.',
    features: [
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].portfolioAccountLimit)} comptes suivis`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].positionLimit)} supports`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].transactionLimit)} opérations`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].valuationLimit)} valorisations`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].taxHistoryEntryLimit)} données fiscales manuelles`,
      'Imports CSV portefeuille et fiscaux inclus',
    ],
    plan: BILLING_PLANS.pro,
  },
] as const;

/**
 * Renders paid plan choices for any quota-gated portfolio workflow.
 *
 * @param props Upgrade reason used to adapt the modal copy.
 * @returns Shared plan comparison content with Checkout links.
 */
export function BillingQuotaUpgradeDialogContent({
  currentPlan = BILLING_PLANS.free,
  reason,
}: {
  currentPlan?: BillingPlan;
  reason: BillingQuotaUpgradeReason;
}) {
  const copy = BILLING_QUOTA_UPGRADE_COPY[reason];
  const plans = getUpgradePlans(currentPlan);

  return (
    <div className="space-y-6">
      <div className="space-y-3 pr-10">
        <CardLabel>{copy.label}</CardLabel>
        <DialogTitle className="text-xl font-semibold tracking-tight text-white">
          {copy.title}
        </DialogTitle>
        <DialogDescription className="text-sm leading-6 text-muted-foreground">
          {getBillingQuotaUpgradeDescription(reason, currentPlan)}
        </DialogDescription>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {plans.map(({ description, features, plan }) => (
          <BillingQuotaUpgradePlanCard
            key={plan}
            currentPlan={currentPlan}
            description={description}
            features={features}
            plan={plan}
          />
        ))}
      </div>
    </div>
  );
}

function getUpgradePlans(currentPlan: BillingPlan) {
  if (currentPlan === BILLING_PLANS.essential) {
    return BILLING_QUOTA_UPGRADE_PLANS.filter(
      ({ plan }) => plan === BILLING_PLANS.pro,
    );
  }

  if (currentPlan === BILLING_PLANS.pro) {
    return [];
  }

  return BILLING_QUOTA_UPGRADE_PLANS;
}

const BILLING_QUOTA_UPGRADE_DESCRIPTIONS = {
  portfolioAccounts: (currentPlan: BillingPlan) =>
    currentPlan === BILLING_PLANS.essential
      ? 'Vous avez atteint la limite de comptes suivis de votre plan Essentiel. Passez au plan Pro pour ajouter davantage de comptes suivis.'
      : 'Votre plan gratuit inclut un compte suivi. Choisissez Essentiel ou Pro pour ajouter davantage de comptes suivis.',
  portfolioImports: (currentPlan: BillingPlan) =>
    currentPlan === BILLING_PLANS.free
      ? 'L’import CSV est inclus dans les plans Essentiel et Pro. Vous pouvez continuer en saisie manuelle ou choisir Essentiel ou Pro.'
      : 'L’import CSV est inclus dans votre plan. Si cette limite apparaît encore, actualisez la page ou contactez le support.',
  positions: (currentPlan: BillingPlan) =>
    currentPlan === BILLING_PLANS.free
      ? 'Vous avez atteint la limite de supports de votre plan gratuit. Choisissez Essentiel ou Pro pour ajouter davantage de supports.'
      : 'Cette limite ne devrait pas être atteinte avec votre plan. Actualisez la page ou contactez le support si le blocage persiste.',
  taxHistoryEntries: (currentPlan: BillingPlan) =>
    currentPlan === BILLING_PLANS.free
      ? 'Vous avez atteint la limite de données fiscales manuelles de votre plan gratuit. Choisissez Essentiel ou Pro pour continuer à compléter l’historique fiscal.'
      : 'Cette limite ne devrait pas être atteinte avec votre plan. Actualisez la page ou contactez le support si le blocage persiste.',
  taxImports: (currentPlan: BillingPlan) =>
    currentPlan === BILLING_PLANS.free
      ? 'L’import CSV fiscal est inclus dans les plans Essentiel et Pro. Vous pouvez continuer en saisie manuelle ou choisir Essentiel ou Pro.'
      : 'L’import CSV fiscal est inclus dans votre plan. Si cette limite apparaît encore, actualisez la page ou contactez le support.',
  transactions: (currentPlan: BillingPlan) =>
    currentPlan === BILLING_PLANS.free
      ? 'Vous avez atteint la limite d’opérations de votre plan gratuit. Choisissez Essentiel ou Pro pour continuer à enrichir votre historique.'
      : 'Cette limite ne devrait pas être atteinte avec votre plan. Actualisez la page ou contactez le support si le blocage persiste.',
  valuations: (currentPlan: BillingPlan) =>
    currentPlan === BILLING_PLANS.essential
      ? 'Vous avez atteint la limite de valorisations de votre plan Essentiel. Passez au plan Pro pour ajouter davantage de valorisations.'
      : 'Vous avez atteint la limite de valorisations de votre plan gratuit. Choisissez Essentiel ou Pro pour continuer à enrichir votre historique.',
} as const satisfies Record<
  BillingQuotaUpgradeReason,
  (currentPlan: BillingPlan) => string
>;

function getBillingQuotaUpgradeDescription(
  reason: BillingQuotaUpgradeReason,
  currentPlan: BillingPlan,
) {
  return BILLING_QUOTA_UPGRADE_DESCRIPTIONS[reason](currentPlan);
}

function BillingQuotaUpgradePlanCard({
  currentPlan,
  description,
  features,
  plan,
}: {
  currentPlan: BillingPlan;
  description: string;
  features: readonly string[];
  plan: PaidBillingPlan;
}) {
  return (
    <article className="flex min-h-full flex-col rounded-[1rem] border border-border bg-background px-4 py-4 shadow-sm dark:bg-card">
      <div className="space-y-2">
        <p className="text-sm font-semibold text-foreground">
          {BILLING_PLAN_LABELS[plan]}
        </p>
        <p className="flex items-baseline gap-1.5">
          <span className="text-2xl font-semibold tracking-tight text-white">
            {formatBillingPrice(BILLING_PLAN_MONTHLY_PRICES[plan])} €
          </span>
          <span className="text-xs text-muted-foreground">/ mois</span>
        </p>
        <div className="space-y-0.5 text-sm text-muted-foreground">
          <p>ou {BILLING_PLAN_ANNUAL_PRICES[plan]} € / an</p>
          <p>soit {getAnnualEquivalentMonthlyLabel(plan)}</p>
        </div>
      </div>

      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {description}
      </p>

      <ul className="mt-4 flex-1 space-y-2.5">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm">
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-accent"
            />
            <span className="text-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      <ActionLink
        className="mt-5 w-full"
        href={`${APP_ROUTES.checkoutPlan}?plan=${plan}&interval=${BILLING_INTERVALS.annual}`}
        iconStart={<CreditCard aria-hidden="true" className="h-4 w-4" />}
        variant="primary"
      >
        {currentPlan === BILLING_PLANS.free ? 'Choisir' : 'Passer à'}{' '}
        {BILLING_PLAN_LABELS[plan]}
      </ActionLink>
    </article>
  );
}

function getAnnualEquivalentMonthlyLabel(plan: PaidBillingPlan) {
  return `${formatBillingPrice(BILLING_PLAN_ANNUAL_PRICES[plan] / 12)} € / mois`;
}
