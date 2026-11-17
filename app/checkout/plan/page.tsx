import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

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
  BILLING_INTERVALS,
  BILLING_PLAN_ANNUAL_PRICES,
  BILLING_PLAN_LABELS,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLAN_QUOTAS,
  BILLING_PLANS,
  formatBillingLimitNumber,
  formatBillingPrice,
  isBillingInterval,
  isPaidBillingPlan,
  type BillingInterval,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { APP_ROUTES } from '@/lib/constants/routes';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { findCurrentLegalAcceptance } from '@/lib/legal/legal-acceptance-repository';

import { CheckoutPlanActions } from './checkout-plan-actions';
import { CheckoutPlanSelector } from './checkout-plan-selector';

type CheckoutPlanPageProps = {
  searchParams?: Promise<{
    interval?: string | string[];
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
  if (!isLegacyBillingEnabled()) redirect(APP_ROUTES.settings);
  const params = await searchParams;
  const selectedPlan = getSelectedPaidPlan(params.plan);
  const selectedInterval = getSelectedBillingInterval(params.interval);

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
          <CheckoutPlanSelector
            selectedInterval={selectedInterval}
            selectedPlan={selectedPlan}
          />

          <Card>
            <CardHeader className="border-b border-border px-6 py-6">
              <div className="space-y-4">
                <CardLabel>Récapitulatif</CardLabel>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <CardTitle size="xl">{planCopy.title}</CardTitle>
                    <CardDescription>
                      {getBillingIntervalTitle(selectedInterval)}
                    </CardDescription>
                  </div>

                  <div className="space-y-1 sm:text-right">
                    <p className="flex items-baseline gap-2 sm:justify-end">
                      <span className="text-4xl font-semibold tracking-tight text-white">
                        {getSelectedPlanPriceLabel(
                          selectedPlan,
                          selectedInterval,
                        )}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {selectedInterval === BILLING_INTERVALS.annual
                          ? '/ an'
                          : '/ mois'}
                      </span>
                    </p>
                    {selectedInterval === BILLING_INTERVALS.annual ? (
                      <p className="text-sm text-muted-foreground">
                        {getAnnualEquivalentMonthlyLabel(selectedPlan)}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </CardHeader>

            <div className="space-y-6 px-6 py-6">
              <div className="rounded-[0.875rem] border border-border bg-muted/30 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Inclus avec {planCopy.title}
                </p>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  {planCopy.quotaSummary}
                </p>
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                {getBillingIntervalDescription(selectedInterval)}
              </p>

              <CheckoutPlanActions
                billingInterval={selectedInterval}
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

function getSelectedBillingInterval(
  value: string | string[] | undefined,
): BillingInterval {
  const interval = Array.isArray(value) ? value[0] : value;
  return isBillingInterval(interval) ? interval : BILLING_INTERVALS.monthly;
}

function getSelectedPlanPriceLabel(
  plan: PaidBillingPlan,
  interval: BillingInterval,
) {
  const price =
    interval === BILLING_INTERVALS.annual
      ? BILLING_PLAN_ANNUAL_PRICES[plan]
      : BILLING_PLAN_MONTHLY_PRICES[plan];

  return `${formatBillingPrice(price)} €`;
}

function getAnnualEquivalentMonthlyLabel(plan: PaidBillingPlan) {
  return `soit ${formatBillingPrice(BILLING_PLAN_ANNUAL_PRICES[plan] / 12)} € / mois`;
}

function getBillingIntervalTitle(interval: BillingInterval) {
  return interval === BILLING_INTERVALS.annual
    ? 'Facturation annuelle'
    : 'Facturation mensuelle';
}

function getBillingIntervalDescription(interval: BillingInterval) {
  return interval === BILLING_INTERVALS.annual
    ? 'Renouvellement automatique annuel. Résiliable à tout moment depuis les paramètres.'
    : 'Facturation chaque mois. Résiliable à tout moment depuis les paramètres.';
}

function getCheckoutPlanCopy(plan: PaidBillingPlan) {
  if (plan === BILLING_PLANS.essential) {
    return {
      quotaSummary: getPlanQuotaSummary(BILLING_PLANS.essential),
      title: BILLING_PLAN_LABELS[BILLING_PLANS.essential],
    };
  }

  return {
    quotaSummary: getPlanQuotaSummary(BILLING_PLANS.pro),
    title: BILLING_PLAN_LABELS[BILLING_PLANS.pro],
  };
}

function getPlanQuotaSummary(plan: PaidBillingPlan) {
  const quotas = BILLING_PLAN_QUOTAS[plan];

  return [
    `${formatBillingLimitNumber(quotas.portfolioAccountLimit)} comptes`,
    `${formatBillingLimitNumber(quotas.positionLimit)} supports`,
    `${formatBillingLimitNumber(quotas.transactionLimit)} opérations`,
    `${formatBillingLimitNumber(quotas.valuationLimit)} valorisations`,
    `${formatBillingLimitNumber(quotas.taxHistoryEntryLimit)} données fiscales`,
  ].join(' · ');
}
