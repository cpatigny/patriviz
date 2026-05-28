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
  isPaidBillingPlan,
  type PaidBillingPlan,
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
type BillingSettingsPageProps = {
  searchParams?: Promise<{
    checkout?: string | string[];
    plan?: string | string[];
  }>;
};

export default async function BillingSettingsPage({
  searchParams = Promise.resolve({}),
}: BillingSettingsPageProps = {}) {
  const params = await searchParams;
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    requireCurrentProfile(),
  ]);
  const { entitlements, subscription, usage } = await getProfileBillingUsage(
    currentProfile.profile.id,
  );
  const status = getBillingStatusCopy(subscription);
  const selectedPlan = getSelectedPaidPlan(params.plan);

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

            <div className="border-b border-border px-6 py-5">
              <BillingMetric
                label="Prix mensuel"
                value={`${BILLING_PLAN_MONTHLY_PRICES[entitlements.accessPlan]} €`}
              />
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="space-y-1">
                <CardLabel>Utilisation du plan</CardLabel>
                <p className="text-sm leading-6 text-muted-foreground">
                  Suivez vos limites avant qu’une création de compte ou de
                  valorisation soit bloquée.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <BillingUsageProgress
                  current={usage.portfolioAccountCount}
                  label="Comptes portefeuille"
                  limit={entitlements.portfolioAccountLimit}
                />
                <BillingUsageProgress
                  current={usage.valuationCount}
                  label="Valorisations"
                  limit={entitlements.valuationLimit}
                />
              </div>
            </div>
          </Card>

          <Card id="changer-formule" className="scroll-mt-8 px-6 py-6">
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
                selectedPlan={selectedPlan}
              />
            </div>
          </Card>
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

function BillingMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

function BillingUsageProgress({
  current,
  label,
  limit,
}: {
  current: number;
  label: string;
  limit: number | null;
}) {
  const usage = getUsageProgress(current, limit);

  return (
    <div className="rounded-[1rem] border border-border bg-background px-4 py-4 shadow-sm dark:bg-card">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="text-xs leading-5 text-muted-foreground">
            {usage.description}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${usage.badgeClassName}`}
        >
          {usage.value}
        </span>
      </div>

      {limit === null ? (
        <div className="mt-4 h-2 rounded-full bg-muted">
          <div className="h-2 rounded-full bg-app-accent-muted" />
        </div>
      ) : (
        <div
          aria-label={label}
          aria-valuemax={limit}
          aria-valuemin={0}
          aria-valuenow={Math.min(current, limit)}
          className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
        >
          <div
            className={`h-full rounded-full transition-[width] ${usage.barClassName}`}
            style={{ width: `${usage.percent}%` }}
          />
        </div>
      )}
    </div>
  );
}

function getUsageProgress(current: number, limit: number | null) {
  if (limit === null) {
    return {
      badgeClassName:
        'border-app-divider-accent-soft bg-app-accent-muted text-accent',
      barClassName: 'bg-accent',
      description: 'Usage illimité avec le plan Pro.',
      percent: 100,
      value: `${current} / illimité`,
    };
  }

  const rawPercent = limit > 0 ? (current / limit) * 100 : 100;
  const percent = Math.min(Math.max(rawPercent, 0), 100);
  const isReached = current >= limit;
  const isWarning = !isReached && percent >= 80;

  if (isReached) {
    return {
      badgeClassName:
        'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
      barClassName: 'bg-red-500',
      description: 'Limite atteinte pour votre plan actuel.',
      percent,
      value: `${current} / ${limit}`,
    };
  }

  if (isWarning) {
    return {
      badgeClassName:
        'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      barClassName: 'bg-amber-500',
      description: 'Vous approchez de la limite de votre plan.',
      percent,
      value: `${current} / ${limit}`,
    };
  }

  return {
    badgeClassName:
      'border-border bg-muted text-muted-foreground dark:text-zinc-200',
    barClassName: 'bg-accent',
    description: 'Usage disponible sur votre plan actuel.',
    percent,
    value: `${current} / ${limit}`,
  };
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
