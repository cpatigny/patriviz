import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CircleCheck, CreditCard } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  BILLING_PLAN_LABELS,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLAN_QUOTAS,
  BILLING_PLANS,
  formatBillingLimitNumber,
  isPaidBillingPlan,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { APP_ROUTES } from '@/lib/constants/routes';
import { findCurrentLegalAcceptance } from '@/lib/legal/legal-acceptance-repository';

import { CheckoutPlanActions } from './checkout-plan-actions';
import { CheckoutPlanSelector } from './checkout-plan-selector';

type CheckoutPlanPageProps = {
  searchParams?: Promise<{
    plan?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: 'Choisir un abonnement',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Renders the authenticated paid-plan confirmation page before Stripe Checkout.
 *
 * @param props Search params containing the selected paid plan.
 * @returns Focused checkout confirmation page.
 */
export default async function CheckoutPlanPage({
  searchParams = Promise.resolve({}),
}: CheckoutPlanPageProps = {}) {
  const params = await searchParams;
  const selectedPlan = getSelectedPaidPlan(params.plan);

  if (!selectedPlan) {
    redirect(APP_ROUTES.settingsBilling);
  }

  const userPromise = getAuthenticatedAppUser();
  const currentProfile = await requireCurrentProfile();
  const [user, legalAcceptance] = await Promise.all([
    userPromise,
    findCurrentLegalAcceptance({
      profileId: currentProfile.profile.id,
      userId: currentProfile.userId,
    }),
  ]);
  const planCopy = getCheckoutPlanCopy(selectedPlan);

  return (
    <AppShell user={user}>
      <AppPage className="max-w-4xl">
        <header className="border-b border-border pb-6">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Abonnement
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Finaliser {planCopy.title}
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Confirmez votre formule, acceptez les conditions, puis vous serez
              redirigé vers Stripe pour le paiement sécurisé.
            </p>
          </div>
        </header>

        <section className="space-y-4">
          <CheckoutPlanSelector selectedPlan={selectedPlan} />

          <Card>
            <CardHeader className="border-b border-border px-6 py-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-3">
                  <CardLabel>Plan sélectionné</CardLabel>
                  <div className="space-y-2">
                    <CardTitle size="xl">{planCopy.title}</CardTitle>
                    <CardDescription className="max-w-2xl">
                      {planCopy.description}
                    </CardDescription>
                  </div>
                </div>
                <CreditCard
                  aria-hidden="true"
                  className="mt-1 h-5 w-5 shrink-0 text-accent"
                />
              </div>
            </CardHeader>

            <div className="space-y-6 px-6 py-6">
              <p className="flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight text-white">
                  {BILLING_PLAN_MONTHLY_PRICES[selectedPlan]} €
                </span>
                <span className="text-sm text-muted-foreground">/ mois</span>
              </p>

              <ul className="grid gap-3">
                {planCopy.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <CircleCheck
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    />
                    <span className="text-foreground">{feature}</span>
                  </li>
                ))}
              </ul>

              <CheckoutPlanActions
                plan={selectedPlan}
                requiresLegalAcceptance={!legalAcceptance}
              />
            </div>
          </Card>

          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Paiement sécurisé par Stripe. Vous pourrez gérer ou annuler votre
            abonnement depuis vos paramètres.
          </p>
        </section>
      </AppPage>
    </AppShell>
  );
}

function getSelectedPaidPlan(
  value: string | string[] | undefined,
): PaidBillingPlan | null {
  const plan = Array.isArray(value) ? value[0] : value;
  return isPaidBillingPlan(plan) ? plan : null;
}

function getCheckoutPlanCopy(plan: PaidBillingPlan) {
  if (plan === BILLING_PLANS.essential) {
    return {
      description:
        'Pour centraliser plusieurs enveloppes avec un contrôle manuel des données.',
      features: [
        `${BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].portfolioAccountLimit} comptes suivis`,
        `${BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].valuationLimit} valorisations`,
        `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].positionLimit)} supports`,
        `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].transactionLimit)} opérations`,
        `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].taxHistoryEntryLimit)} données fiscales manuelles`,
        'Imports CSV portefeuille et fiscaux inclus',
      ],
      title: BILLING_PLAN_LABELS[BILLING_PLANS.essential],
    };
  }

  return {
    description:
      'Pour les patrimoines plus étendus, les historiques denses et les usages très élevés.',
    features: [
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].portfolioAccountLimit)} comptes suivis`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].valuationLimit)} valorisations`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].positionLimit)} supports`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].transactionLimit)} opérations`,
      `Jusqu’à ${formatBillingLimitNumber(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro].taxHistoryEntryLimit)} données fiscales manuelles`,
      'Imports CSV portefeuille et fiscaux inclus',
    ],
    title: BILLING_PLAN_LABELS[BILLING_PLANS.pro],
  };
}
