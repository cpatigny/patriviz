import type { Metadata } from 'next';
import { ArrowLeft, AlertTriangle, CheckCircle2, Clock3 } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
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
} from '@/lib/billing/billing-plans';
import { BILLING_SUBSCRIPTION_STATUSES } from '@/lib/billing/billing-entitlements';
import { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import { APP_ROUTES } from '@/lib/constants/routes';

import { BillingActions } from './billing-actions';

export const metadata: Metadata = {
  title: 'Facturation',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Renders billing settings, quotas, and Stripe subscription actions.
 */
export default async function BillingSettingsPage() {
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    requireCurrentProfile(),
  ]);
  const { entitlements, subscription, usage } = await getProfileBillingUsage(
    currentProfile.profile.id,
  );
  const status = getBillingStatusCopy(subscription);

  return (
    <AppShell user={user}>
      <AppPage className="max-w-4xl">
        <header className="border-b border-border pb-6">
          <div className="max-w-3xl space-y-4">
            <ActionLink
              href={APP_ROUTES.settings}
              variant="subtle"
              size="compact"
              iconStart={
                <ArrowLeft
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                />
              }
            >
              Retour aux paramètres
            </ActionLink>
            <div className="space-y-2">
              <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Facturation
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Abonnement
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Gérez l’accès payant Patriviz, les limites de portefeuille et les
              changements de formule via Stripe.
            </p>
          </div>
        </header>

        <section className="flex flex-col gap-4">
          <Card>
            <CardHeader
              layout="split"
              className="border-b border-border px-6 py-6"
            >
              <div className="space-y-3">
                <CardLabel>Plan actuel</CardLabel>
                <div className="space-y-2">
                  <CardTitle size="xl">
                    {BILLING_PLAN_LABELS[entitlements.accessPlan]}
                  </CardTitle>
                  <CardDescription className="max-w-2xl">
                    {status.description}
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm text-zinc-200">
                <status.icon aria-hidden="true" className="h-4 w-4" />
                {status.label}
              </div>
            </CardHeader>

            <div className="grid gap-0 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
              <BillingMetric
                label="Prix mensuel"
                value={`${BILLING_PLAN_MONTHLY_PRICES[entitlements.accessPlan]} €`}
              />
              <BillingMetric
                label="Comptes"
                value={formatUsage(
                  usage.portfolioAccountCount,
                  entitlements.portfolioAccountLimit,
                )}
              />
              <BillingMetric
                label="Valorisations"
                value={formatUsage(
                  usage.valuationCount,
                  entitlements.valuationLimit,
                )}
              />
            </div>
          </Card>

          <Card className="px-6 py-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <CardLabel>Changer de formule</CardLabel>
                <CardTitle size="lg">Essentiel ou Pro</CardTitle>
                <CardDescription className="max-w-2xl">
                  Essentiel inclut{' '}
                  {
                    BILLING_PLAN_QUOTAS[BILLING_PLANS.essential]
                      .portfolioAccountLimit
                  }{' '}
                  comptes et{' '}
                  {BILLING_PLAN_QUOTAS[BILLING_PLANS.essential].valuationLimit}{' '}
                  valorisations. Pro retire les limites de comptes et de
                  valorisations.
                </CardDescription>
              </div>
              <BillingActions
                hasStripeCustomer={Boolean(subscription?.stripeCustomerId)}
              />
            </div>
          </Card>
        </section>
      </AppPage>
    </AppShell>
  );
}

function BillingMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1 px-6 py-5">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

function formatUsage(current: number, limit: number | null) {
  return limit === null ? `${current} / illimité` : `${current} / ${limit}`;
}

function getBillingStatusCopy(
  subscription: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['subscription'],
) {
  if (!subscription || subscription.plan === 'FREE') {
    return {
      description:
        'Vous utilisez la version gratuite. Les exports de données personnelles restent disponibles.',
      icon: CheckCircle2,
      label: 'Gratuit',
    };
  }

  if (
    subscription.cancelAtPeriodEnd &&
    subscription.currentPeriodEnd &&
    ['ACTIVE', 'TRIALING', 'PAST_DUE'].includes(subscription.subscriptionStatus)
  ) {
    return {
      description: `Votre abonnement reste actif jusqu’au ${subscription.currentPeriodEnd.toLocaleDateString('fr-FR')}.`,
      icon: Clock3,
      label: 'Annulé à échéance',
    };
  }

  if (
    subscription.subscriptionStatus === BILLING_SUBSCRIPTION_STATUSES.pastDue
  ) {
    return {
      description:
        'Stripe signale un paiement en retard. L’accès payant est conservé temporairement.',
      icon: AlertTriangle,
      label: 'Paiement en retard',
    };
  }

  if (
    ['UNPAID', 'CANCELED', 'INCOMPLETE_EXPIRED', 'PAUSED'].includes(
      subscription.subscriptionStatus,
    )
  ) {
    return {
      description:
        'L’abonnement payant n’est plus actif. Les limites gratuites s’appliquent.',
      icon: AlertTriangle,
      label: 'Retour gratuit',
    };
  }

  return {
    description: 'Votre abonnement payant est actif.',
    icon: CheckCircle2,
    label: 'Actif',
  };
}
