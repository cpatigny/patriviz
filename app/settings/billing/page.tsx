import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Clock3 } from 'lucide-react';
import type Stripe from 'stripe';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink, BackLink } from '@/components/ui/action';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  BILLING_INTERVALS,
  BILLING_PLAN_ANNUAL_PRICES,
  BILLING_PLAN_LABELS,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLANS,
  formatBillingPrice,
  formatBillingLimitNumber,
  getIntervalForStripePriceId,
  type BillingInterval,
  type BillingPlan,
} from '@/lib/billing/billing-plans';
import { BILLING_SUBSCRIPTION_STATUSES } from '@/lib/billing/billing-entitlements';
import { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import { getStripeClient } from '@/lib/billing/stripe';
import { refreshBillingSubscriptionFromStripeForProfile } from '@/lib/billing/subscription-refresh';
import { getWithdrawalPreview } from '@/lib/billing/withdrawal-workflow';
import { getServerEnv } from '@/lib/config/server-env';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { APP_ROUTES } from '@/lib/constants/routes';

import { BillingCancellationBanner } from './billing-cancellation-banner';
import { BillingPlanCards } from './billing-plan-cards';
import { BillingPortalButton } from './billing-portal-button';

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
  }>;
};

export default async function BillingSettingsPage({
  searchParams = Promise.resolve({}),
}: BillingSettingsPageProps = {}) {
  if (!isLegacyBillingEnabled()) redirect(APP_ROUTES.settings);
  const params = await searchParams;
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    requireCurrentProfile(),
  ]);
  const billingRefresh = await refreshBillingSubscriptionFromStripeForProfile(
    currentProfile.profile.id,
  );
  const [{ entitlements, subscription, usage }, withdrawal] = await Promise.all(
    [
      getProfileBillingUsage(currentProfile.profile.id),
      getWithdrawalPreview({
        profileId: currentProfile.profile.id,
        userId: currentProfile.userId,
      }),
    ],
  );
  const checkoutReturnState = getCheckoutReturnState(params.checkout);
  const isCheckoutActivationPending =
    checkoutReturnState === 'success' && !entitlements.hasPaidAccess;
  const status = getBillingStatusCopy(subscription);
  const scheduledCancellation = getScheduledBillingCancellation(subscription);
  const paymentIssue = getBillingPaymentIssue(subscription);
  const trialState = getBillingTrialState(
    subscription,
    await hasTrialPaymentMethod(subscription),
    user.requiresSubscriptionLegalAcceptance,
  );
  const billingInterval = getCurrentBillingInterval(subscription);
  const canOpenBillingPortal =
    entitlements.hasPaidAccess &&
    Boolean(subscription?.stripeCustomerId) &&
    !user.requiresSubscriptionLegalAcceptance;

  return (
    <AppShell user={user}>
      <AppPage className="max-w-4xl">
        <header className="border-b border-border pb-6">
          <div className="max-w-3xl space-y-4">
            <BackLink href={APP_ROUTES.settings}>
              Retour aux paramètres
            </BackLink>
            <div className="space-y-2">
              <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Facturation
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Abonnement
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Gérez l’accès payant Patriviz, les quotas du profil et les
              changements de formule via Stripe.
            </p>
          </div>
        </header>

        <BillingSettingsAlerts
          canOpenBillingPortal={canOpenBillingPortal}
          checkoutReturnState={checkoutReturnState}
          entitlements={entitlements}
          paymentIssue={paymentIssue}
          scheduledCancellation={scheduledCancellation}
          scheduledPlanChange={billingRefresh.scheduledPlanChange}
          trialState={trialState}
        />

        <section className="flex flex-col gap-4">
          <BillingWithdrawalCard
            status={withdrawal.status}
            hasHistory={withdrawal.hasHistory ?? false}
          />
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
              <div className="flex flex-col items-start gap-3 sm:items-end">
                <div className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm text-zinc-200">
                  <status.icon aria-hidden="true" className="h-4 w-4" />
                  {status.label}
                </div>
                {canOpenBillingPortal ? <BillingPortalButton /> : null}
              </div>
            </CardHeader>

            <div className="border-b border-border px-6 py-5">
              <BillingMetric
                label="Tarif actuel"
                value={getCurrentBillingPriceSummary({
                  accessPlan: entitlements.accessPlan,
                  billingInterval,
                  subscription,
                })}
              />
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="space-y-1">
                <CardLabel>Utilisation du plan</CardLabel>
                <p className="text-sm leading-6 text-muted-foreground">
                  Suivez vos limites avant qu’une création soit bloquée.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <BillingUsageProgress
                  current={usage.portfolioAccountCount}
                  label="Comptes suivis"
                  limit={entitlements.portfolioAccountLimit}
                />
                <BillingUsageProgress
                  current={usage.portfolioPositionCount}
                  label="Supports"
                  limit={entitlements.positionLimit}
                />
                <BillingUsageProgress
                  current={usage.portfolioTransactionCount}
                  label="Opérations"
                  limit={entitlements.transactionLimit}
                />
                <BillingUsageProgress
                  current={usage.valuationCount}
                  label="Valorisations"
                  limit={entitlements.valuationLimit}
                />
                <BillingUsageProgress
                  current={usage.taxHistoryEntryCount}
                  label="Données fiscales"
                  limit={entitlements.taxHistoryEntryLimit}
                />
              </div>
            </div>
          </Card>

          <Card id="plans" className="scroll-mt-8 px-6 py-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <CardLabel>Plans</CardLabel>
                <CardTitle size="lg">Comparer les formules</CardTitle>
                <CardDescription className="max-w-2xl">
                  Retrouvez les limites de chaque plan, votre formule actuelle
                  et les actions disponibles pour vous abonner ou modifier votre
                  abonnement.
                </CardDescription>
              </div>
              <BillingPlanCards
                currentPlan={entitlements.accessPlan}
                currentPlanInterval={billingInterval}
                hasPaidAccess={entitlements.hasPaidAccess}
                hasStripeCustomer={Boolean(subscription?.stripeCustomerId)}
                isCheckoutActivationPending={isCheckoutActivationPending}
              />
            </div>
          </Card>
        </section>
      </AppPage>
    </AppShell>
  );
}

/** Shows the server-confirmed withdrawal action or access to an existing receipt. */
function BillingWithdrawalCard({
  status,
  hasHistory = false,
}: {
  status: Awaited<ReturnType<typeof getWithdrawalPreview>>['status'];
  hasHistory?: boolean;
}) {
  if (status === 'unavailable')
    return (
      <Card className="space-y-3 px-6 py-5">
        <CardTitle size="lg">Rétractation et justificatifs</CardTitle>
        <CardDescription>
          Retrouvez vos demandes précédentes ou vérifiez les possibilités de
          rétractation de votre abonnement.
        </CardDescription>
        <ActionLink href={APP_ROUTES.settingsWithdrawal} variant="surface">
          Accéder à la rétractation
        </ActionLink>
      </Card>
    );
  if (hasHistory && status !== 'accepted')
    return (
      <Card className="space-y-3 px-6 py-5">
        <CardTitle size="lg">Vos rétractations</CardTitle>
        {status === 'eligible' && (
          <ActionLink href={APP_ROUTES.settingsWithdrawal} variant="surface">
            Se rétracter de mon abonnement
          </ActionLink>
        )}
        <ActionLink
          href={`${APP_ROUTES.settingsWithdrawal}#historique`}
          variant="subtle"
        >
          Consulter mes rétractations
        </ActionLink>
      </Card>
    );
  if (status !== 'eligible' && status !== 'accepted') return null;
  const accepted = status === 'accepted';
  return (
    <Card className="space-y-3 px-6 py-5">
      <CardTitle size="lg">
        {accepted ? 'Votre rétractation' : 'Droit de rétractation'}
      </CardTitle>
      <CardDescription>
        {accepted
          ? 'Consultez le suivi de votre demande et téléchargez votre accusé de réception.'
          : 'Vous pouvez vous rétracter pendant le délai légal et conserver un accusé de réception de votre demande.'}
      </CardDescription>
      <ActionLink href={APP_ROUTES.settingsWithdrawal} variant="surface">
        {accepted
          ? 'Consulter ma rétractation'
          : 'Se rétracter de mon abonnement'}
      </ActionLink>
    </Card>
  );
}

function BillingCheckoutReturnBanner({
  accessPlan,
  checkoutState,
  hasPaidAccess,
  portfolioAccountLimit,
  positionLimit,
  taxHistoryEntryLimit,
  transactionLimit,
  valuationLimit,
}: {
  accessPlan: BillingPlan;
  checkoutState: 'cancelled' | 'success';
  hasPaidAccess: boolean;
  portfolioAccountLimit: number | null;
  positionLimit: number | null;
  taxHistoryEntryLimit: number | null;
  transactionLimit: number | null;
  valuationLimit: number | null;
}) {
  if (checkoutState === 'cancelled') {
    return (
      <StatusAlert
        description="Aucun abonnement n’a été activé. Vous pouvez réessayer quand vous voulez."
        title="Paiement annulé"
        variant="notice"
      />
    );
  }

  if (!hasPaidAccess) {
    return (
      <StatusAlert
        description="Votre abonnement est en cours d’activation. Le plan actif apparaîtra ici dès réception de la confirmation Stripe."
        title="Paiement confirmé"
        variant="warning"
      />
    );
  }

  return (
    <StatusAlert
      description={`Vous êtes maintenant sur le plan ${BILLING_PLAN_LABELS[accessPlan]} : ${getBillingLimitSummary({ portfolioAccountLimit, positionLimit, taxHistoryEntryLimit, transactionLimit, valuationLimit })}.`}
      title="Abonnement activé"
      variant="success"
    />
  );
}

function BillingScheduledPlanChangeBanner({
  currentInterval,
  currentPlan,
  effectiveAt,
  targetInterval,
  targetPlan,
}: {
  currentInterval: BillingInterval | null;
  currentPlan: BillingPlan;
  effectiveAt: Date;
  targetInterval: BillingInterval | null;
  targetPlan: BillingPlan;
}) {
  return (
    <StatusAlert
      description={getScheduledBillingChangeDescription({
        currentInterval,
        currentPlan,
        effectiveAt,
        targetInterval,
        targetPlan,
      })}
      title="Changement d’abonnement programmé"
      variant="notice"
    />
  );
}

function BillingPaymentIssueAlert({
  paymentIssue,
}: {
  paymentIssue: ReturnType<typeof getBillingPaymentIssue>;
}) {
  if (!paymentIssue) {
    return null;
  }

  return (
    <BillingPaymentIssueBanner
      description={paymentIssue.description}
      title={paymentIssue.title}
      variant={paymentIssue.variant}
    />
  );
}

function BillingTrialBanner({
  canOpenBillingPortal,
  endsOnLabel,
  hasPaymentMethod,
  planLabel,
  requiresLegalAcceptance,
}: {
  canOpenBillingPortal: boolean;
  endsOnLabel: string;
  hasPaymentMethod: boolean;
  planLabel: string;
  requiresLegalAcceptance: boolean;
}) {
  return (
    <StatusAlert
      action={
        canOpenBillingPortal ? (
          <BillingPortalButton
            buttonClassName="w-fit"
            className="sm:items-start"
            label={
              hasPaymentMethod
                ? 'Gérer mon abonnement'
                : 'Ajouter un moyen de paiement'
            }
          />
        ) : null
      }
      description={
        requiresLegalAcceptance
          ? `Votre essai ${planLabel} est actif jusqu'au ${endsOnLabel}. Acceptez les conditions d'abonnement affichées par Patriviz avant d'ajouter un moyen de paiement.`
          : hasPaymentMethod
            ? `Votre essai ${planLabel} est actif jusqu'au ${endsOnLabel}. Votre carte est enregistrée : l'abonnement continuera en mensuel payant à la fin de l'essai, sauf résiliation avant.`
            : `Votre essai ${planLabel} est actif jusqu'au ${endsOnLabel}. Si vous ajoutez une carte, l'abonnement continuera en mensuel payant à la fin de l'essai, sauf résiliation avant.`
      }
      title="Période d'essai active"
      variant="notice"
    />
  );
}

function BillingSettingsAlerts({
  canOpenBillingPortal,
  checkoutReturnState,
  entitlements,
  paymentIssue,
  scheduledCancellation,
  scheduledPlanChange,
  trialState,
}: {
  canOpenBillingPortal: boolean;
  checkoutReturnState: ReturnType<typeof getCheckoutReturnState>;
  entitlements: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['entitlements'];
  paymentIssue: ReturnType<typeof getBillingPaymentIssue>;
  scheduledCancellation: ReturnType<typeof getScheduledBillingCancellation>;
  scheduledPlanChange: Awaited<
    ReturnType<typeof refreshBillingSubscriptionFromStripeForProfile>
  >['scheduledPlanChange'];
  trialState: ReturnType<typeof getBillingTrialState>;
}) {
  return (
    <>
      {checkoutReturnState ? (
        <BillingCheckoutReturnBanner
          accessPlan={entitlements.accessPlan}
          checkoutState={checkoutReturnState}
          hasPaidAccess={entitlements.hasPaidAccess}
          portfolioAccountLimit={entitlements.portfolioAccountLimit}
          positionLimit={entitlements.positionLimit}
          taxHistoryEntryLimit={entitlements.taxHistoryEntryLimit}
          transactionLimit={entitlements.transactionLimit}
          valuationLimit={entitlements.valuationLimit}
        />
      ) : null}
      <BillingPaymentIssueAlert paymentIssue={paymentIssue} />
      {trialState ? (
        <BillingTrialBanner
          canOpenBillingPortal={canOpenBillingPortal}
          endsOnLabel={trialState.endsOnLabel}
          hasPaymentMethod={trialState.hasPaymentMethod}
          planLabel={BILLING_PLAN_LABELS[trialState.plan]}
          requiresLegalAcceptance={trialState.requiresLegalAcceptance}
        />
      ) : null}
      {scheduledCancellation ? (
        <BillingCancellationBanner
          expiresOnLabel={scheduledCancellation.expiresOnLabel}
          planLabel={BILLING_PLAN_LABELS[scheduledCancellation.plan]}
        />
      ) : null}
      {scheduledPlanChange ? (
        <BillingScheduledPlanChangeBanner
          currentInterval={scheduledPlanChange.currentInterval}
          currentPlan={scheduledPlanChange.currentPlan}
          effectiveAt={scheduledPlanChange.effectiveAt}
          targetInterval={scheduledPlanChange.targetInterval}
          targetPlan={scheduledPlanChange.targetPlan}
        />
      ) : null}
    </>
  );
}

function BillingPaymentIssueBanner({
  description,
  title,
  variant,
}: {
  description: string;
  title: string;
  variant: 'error' | 'warning';
}) {
  return (
    <StatusAlert
      action={
        <BillingPortalButton
          buttonClassName="w-fit"
          className="sm:items-start"
          label="Gérer mon abonnement"
        />
      }
      description={description}
      title={title}
      variant={variant}
    />
  );
}

function getScheduledBillingChangeDescription({
  currentInterval,
  currentPlan,
  effectiveAt,
  targetInterval,
  targetPlan,
}: {
  currentInterval: BillingInterval | null;
  currentPlan: BillingPlan;
  effectiveAt: Date;
  targetInterval: BillingInterval | null;
  targetPlan: BillingPlan;
}) {
  const effectiveDate = effectiveAt.toLocaleDateString('fr-FR');
  const currentPlanLabel = getBillingPlanWithIntervalLabel({
    interval: currentInterval,
    plan: currentPlan,
  });
  const targetPlanLabel = getBillingPlanWithIntervalLabel({
    interval: targetInterval,
    plan: targetPlan,
  });

  if (
    currentPlan === targetPlan &&
    currentInterval !== targetInterval &&
    targetInterval
  ) {
    return `Votre facturation passera en ${getBillingIntervalLabel(targetInterval)} le ${effectiveDate}. Votre formule ${currentPlanLabel} reste active jusque-là.`;
  }

  return `Votre formule ${currentPlanLabel} reste active jusqu’au ${effectiveDate}. La formule ${targetPlanLabel} prendra effet à cette date.`;
}

function getBillingPlanWithIntervalLabel({
  interval,
  plan,
}: {
  interval: BillingInterval | null;
  plan: BillingPlan;
}) {
  const planLabel = BILLING_PLAN_LABELS[plan];

  if (interval === BILLING_INTERVALS.annual) {
    return `${planLabel} annuelle`;
  }

  if (interval === BILLING_INTERVALS.monthly) {
    return `${planLabel} mensuelle`;
  }

  return planLabel;
}

function getBillingIntervalLabel(interval: BillingInterval) {
  return interval === BILLING_INTERVALS.annual ? 'annuel' : 'mensuel';
}

function getCheckoutReturnState(checkout: string | string[] | undefined) {
  const values = Array.isArray(checkout) ? checkout : [checkout];

  if (values.includes('success')) {
    return 'success';
  }

  return values.includes('cancelled') ? 'cancelled' : null;
}

function getScheduledBillingCancellation(
  subscription: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['subscription'],
) {
  if (
    !subscription?.cancelAtPeriodEnd ||
    !subscription.currentPeriodEnd ||
    subscription.plan === 'FREE' ||
    !['ACTIVE', 'TRIALING', 'PAST_DUE'].includes(
      subscription.subscriptionStatus,
    )
  ) {
    return null;
  }

  return {
    expiresOnLabel: subscription.currentPeriodEnd.toLocaleDateString('fr-FR'),
    plan: subscription.plan,
  };
}

function getBillingTrialState(
  subscription: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['subscription'],
  hasPaymentMethod: boolean,
  requiresLegalAcceptance: boolean,
) {
  if (
    !subscription?.currentPeriodEnd ||
    subscription.plan === BILLING_PLANS.free ||
    subscription.subscriptionStatus !== BILLING_SUBSCRIPTION_STATUSES.trialing
  ) {
    return null;
  }

  return {
    endsOnLabel: subscription.currentPeriodEnd.toLocaleDateString('fr-FR'),
    hasPaymentMethod,
    plan: subscription.plan,
    requiresLegalAcceptance,
  };
}

async function hasTrialPaymentMethod(
  subscription: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['subscription'],
) {
  if (
    !subscription?.stripeCustomerId ||
    subscription.subscriptionStatus !== BILLING_SUBSCRIPTION_STATUSES.trialing
  ) {
    return false;
  }

  try {
    const stripe = getStripeClient();
    const [customer, paymentMethods, stripeSubscription] = await Promise.all([
      stripe.customers.retrieve(subscription.stripeCustomerId),
      stripe.paymentMethods.list({
        customer: subscription.stripeCustomerId,
        limit: 1,
        type: 'card',
      }),
      subscription.stripeSubscriptionId
        ? stripe.subscriptions.retrieve(subscription.stripeSubscriptionId)
        : Promise.resolve(null),
    ]);

    return (
      hasCustomerDefaultPaymentMethod(customer) ||
      paymentMethods.data.length > 0 ||
      Boolean(stripeSubscription?.default_payment_method)
    );
  } catch {
    return false;
  }
}

function hasCustomerDefaultPaymentMethod(
  customer: Stripe.Customer | Stripe.DeletedCustomer,
) {
  return (
    !('deleted' in customer && customer.deleted) &&
    Boolean(
      customer.invoice_settings.default_payment_method ||
      customer.default_source,
    )
  );
}

function getBillingPaymentIssue(
  subscription: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['subscription'],
) {
  if (!subscription || !subscription.stripeCustomerId) {
    return null;
  }

  if (
    subscription.subscriptionStatus === BILLING_SUBSCRIPTION_STATUSES.pastDue
  ) {
    return {
      description:
        'Stripe signale un paiement en retard. Votre accès payant est conservé temporairement, mais vous devez mettre à jour votre moyen de paiement.',
      title: 'Paiement en retard',
      variant: 'warning',
    } as const;
  }

  if (
    subscription.subscriptionStatus === BILLING_SUBSCRIPTION_STATUSES.unpaid
  ) {
    return {
      description:
        'Votre abonnement est impayé. Les limites gratuites s’appliquent jusqu’à régularisation du paiement dans Stripe.',
      title: 'Abonnement impayé',
      variant: 'error',
    } as const;
  }

  if (
    subscription.subscriptionStatus === BILLING_SUBSCRIPTION_STATUSES.incomplete
  ) {
    return {
      description:
        'Le paiement n’a pas encore été finalisé. Vérifiez votre moyen de paiement ou terminez l’authentification bancaire dans Stripe.',
      title: 'Paiement incomplet',
      variant: 'warning',
    } as const;
  }

  return null;
}

function formatBillingLimit(
  singularLabel: string,
  pluralLabel: string,
  limit: number | null,
) {
  if (limit === null) {
    return `Quota non défini pour ${pluralLabel}`;
  }

  return `${formatBillingLimitNumber(limit)} ${limit > 1 ? pluralLabel : singularLabel}`;
}

function getBillingPlanPriceSummary(
  plan: BillingPlan,
  interval: BillingInterval | null,
) {
  const monthlyPrice = `${formatBillingPrice(BILLING_PLAN_MONTHLY_PRICES[plan])} € / mois`;

  if (plan === BILLING_PLANS.free || interval !== BILLING_INTERVALS.annual) {
    return monthlyPrice;
  }

  return `${BILLING_PLAN_ANNUAL_PRICES[plan]} € / an, soit ${formatBillingPrice(BILLING_PLAN_ANNUAL_PRICES[plan] / 12)} € / mois`;
}

function getCurrentBillingPriceSummary({
  accessPlan,
  billingInterval,
  subscription,
}: {
  accessPlan: BillingPlan;
  billingInterval: BillingInterval | null;
  subscription: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['subscription'];
}) {
  if (
    subscription?.subscriptionStatus ===
      BILLING_SUBSCRIPTION_STATUSES.trialing &&
    accessPlan !== BILLING_PLANS.free
  ) {
    return "0 € pendant l'essai";
  }

  return getBillingPlanPriceSummary(accessPlan, billingInterval);
}

function getCurrentBillingInterval(
  subscription: Awaited<
    ReturnType<typeof getProfileBillingUsage>
  >['subscription'],
) {
  if (!subscription?.priceId || subscription.plan === BILLING_PLANS.free) {
    return null;
  }

  return getIntervalForStripePriceId(subscription.priceId, getServerEnv());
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
      description: 'Aucun plafond chiffré n’est défini pour ce compteur.',
      percent: 100,
      value: `${formatBillingLimitNumber(current)} / non défini`,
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
      value: `${formatBillingLimitNumber(current)} / ${formatBillingLimitNumber(limit)}`,
    };
  }

  if (isWarning) {
    return {
      badgeClassName:
        'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      barClassName: 'bg-amber-500',
      description: 'Vous approchez de la limite de votre plan.',
      percent,
      value: `${formatBillingLimitNumber(current)} / ${formatBillingLimitNumber(limit)}`,
    };
  }

  return {
    badgeClassName:
      'border-border bg-muted text-muted-foreground dark:text-zinc-200',
    barClassName: 'bg-accent',
    description: 'Disponible sur votre plan actuel.',
    percent,
    value: `${formatBillingLimitNumber(current)} / ${formatBillingLimitNumber(limit)}`,
  };
}

function getBillingLimitSummary({
  portfolioAccountLimit,
  positionLimit,
  taxHistoryEntryLimit,
  transactionLimit,
  valuationLimit,
}: {
  portfolioAccountLimit: number | null;
  positionLimit: number | null;
  taxHistoryEntryLimit: number | null;
  transactionLimit: number | null;
  valuationLimit: number | null;
}) {
  return [
    formatBillingLimit('compte suivi', 'comptes suivis', portfolioAccountLimit),
    formatBillingLimit('support', 'supports', positionLimit),
    formatBillingLimit('opération', 'opérations', transactionLimit),
    formatBillingLimit('valorisation', 'valorisations', valuationLimit),
    formatBillingLimit(
      'donnée fiscale manuelle',
      'données fiscales manuelles',
      taxHistoryEntryLimit,
    ),
    'imports CSV portefeuille et fiscaux inclus',
  ].join(', ');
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
    subscription.subscriptionStatus === BILLING_SUBSCRIPTION_STATUSES.trialing
  ) {
    return {
      description: subscription.currentPeriodEnd
        ? `Votre essai est actif jusqu'au ${subscription.currentPeriodEnd.toLocaleDateString('fr-FR')}.`
        : 'Votre essai est actif.',
      icon: Clock3,
      label: 'Essai actif',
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
