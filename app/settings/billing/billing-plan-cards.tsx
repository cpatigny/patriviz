'use client';

import { useState } from 'react';
import { CheckCircle2, CircleX, CreditCard, ExternalLink } from 'lucide-react';

import { ActionButton, ActionLink } from '@/components/ui/action';
import {
  BILLING_INTERVALS,
  BILLING_PLAN_ANNUAL_PRICES,
  BILLING_PLAN_LABELS,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLANS,
  formatBillingPrice,
  type BillingInterval,
  type BillingPlan,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import {
  BILLING_PLAN_DESCRIPTIONS,
  getBillingPlanFeatures,
  type BillingPlanFeature,
} from '@/lib/billing/billing-plan-copy';
import { APP_ROUTES } from '@/lib/constants/routes';
import { readJsonObjectResponse } from '@/lib/http/read-json-object-response';

type BillingPlanCardsProps = {
  currentPlan: BillingPlan;
  currentPlanInterval?: BillingInterval | null;
  hasPaidAccess: boolean;
  hasStripeCustomer: boolean;
  isCheckoutActivationPending?: boolean;
};

const BILLING_PLAN_CARD_DATA = [
  {
    description: BILLING_PLAN_DESCRIPTIONS[BILLING_PLANS.free],
    features: getBillingPlanFeatures(BILLING_PLANS.free),
    plan: BILLING_PLANS.free,
  },
  {
    description: BILLING_PLAN_DESCRIPTIONS[BILLING_PLANS.essential],
    features: getBillingPlanFeatures(BILLING_PLANS.essential),
    plan: BILLING_PLANS.essential,
  },
  {
    description: BILLING_PLAN_DESCRIPTIONS[BILLING_PLANS.pro],
    features: getBillingPlanFeatures(BILLING_PLANS.pro),
    plan: BILLING_PLANS.pro,
  },
] as const;

/**
 * Renders selectable billing plans in settings, highlighting the active plan
 * and routing paid changes through Checkout or the Stripe Customer Portal.
 *
 * @param props Active plan and Stripe customer availability.
 * @returns Plan comparison cards for billing settings.
 */
export function BillingPlanCards({
  currentPlan,
  currentPlanInterval = null,
  hasPaidAccess,
  hasStripeCustomer,
  isCheckoutActivationPending = false,
}: BillingPlanCardsProps) {
  const [isPortalPending, setIsPortalPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openPortal(plan?: PaidBillingPlan) {
    setIsPortalPending(true);
    setError(null);

    try {
      const response = await fetch('/api/billing/portal', {
        ...(plan
          ? {
              body: JSON.stringify({ plan }),
              headers: { 'Content-Type': 'application/json' },
            }
          : {}),
        method: 'POST',
      });
      const body = await readJsonObjectResponse(response);

      if (!response.ok || typeof body.url !== 'string') {
        setError(
          typeof body.message === 'string'
            ? body.message
            : 'Impossible d’ouvrir le portail Stripe.',
        );
        return;
      }

      window.location.assign(body.url);
    } finally {
      setIsPortalPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        {BILLING_PLAN_CARD_DATA.map(({ description, features, plan }) => (
          <BillingPlanCard
            key={plan}
            currentPlan={currentPlan}
            currentPlanInterval={currentPlanInterval}
            description={description}
            features={features}
            hasPaidAccess={hasPaidAccess}
            hasStripeCustomer={hasStripeCustomer}
            isCheckoutActivationPending={isCheckoutActivationPending}
            isPortalPending={isPortalPending}
            onOpenPortal={openPortal}
            plan={plan}
          />
        ))}
      </div>

      {error ? <p className="text-app-danger-text text-sm">{error}</p> : null}
    </div>
  );
}

function BillingPlanCard({
  currentPlan,
  currentPlanInterval,
  description,
  features,
  hasStripeCustomer,
  hasPaidAccess,
  isCheckoutActivationPending,
  isPortalPending,
  onOpenPortal,
  plan,
}: {
  currentPlan: BillingPlan;
  currentPlanInterval: BillingInterval | null;
  description: string;
  features: readonly BillingPlanFeature[];
  hasStripeCustomer: boolean;
  hasPaidAccess: boolean;
  isCheckoutActivationPending: boolean;
  isPortalPending: boolean;
  onOpenPortal: (plan?: PaidBillingPlan) => void;
  plan: BillingPlan;
}) {
  const isCurrent = currentPlan === plan;
  const isPaidPlan = plan !== BILLING_PLANS.free;
  const priceDisplay = getPlanPriceDisplay({
    interval: isCurrent ? currentPlanInterval : null,
    isCurrent,
    isPaidPlan,
    plan,
  });

  return (
    <article
      className={`flex min-h-full flex-col rounded-[1rem] border bg-background px-5 py-5 shadow-sm dark:bg-card ${
        isCurrent
          ? 'border-app-divider-accent-strong ring-1 ring-app-divider-accent-soft'
          : 'border-border'
      }`}
    >
      <div className="space-y-2">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">
            {BILLING_PLAN_LABELS[plan]}
          </p>
          {isCurrent ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-2.5 py-1 text-xs font-medium text-accent">
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
              {getCurrentPlanBadgeLabel(currentPlanInterval)}
            </span>
          ) : null}
        </div>
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="whitespace-nowrap text-3xl font-semibold tracking-tight text-white">
            {priceDisplay.primary}
          </span>
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {priceDisplay.primarySuffix}
          </span>
        </p>
        {priceDisplay.secondary.length > 0 ? (
          <div className="space-y-0.5 text-sm text-muted-foreground">
            {priceDisplay.secondary.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : null}
      </div>

      <p className="mt-4 text-sm leading-6 text-muted-foreground lg:min-h-12">
        {description}
      </p>

      <ul className="mt-5 flex-1 space-y-3">
        {features.map(({ included, label }) => (
          <li
            aria-label={`${included ? 'Inclus' : 'Non inclus'} : ${label}`}
            key={label}
            className="flex items-start gap-2.5 text-sm"
          >
            {included ? (
              <CheckCircle2
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
              />
            ) : (
              <CircleX
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
              />
            )}
            <span className="text-foreground">{label}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <BillingPlanCardAction
          hasStripeCustomer={hasStripeCustomer}
          hasPaidAccess={hasPaidAccess}
          isCurrent={isCurrent}
          isCheckoutActivationPending={isCheckoutActivationPending}
          isPaidPlan={isPaidPlan}
          isPortalPending={isPortalPending}
          onOpenPortal={onOpenPortal}
          plan={plan}
        />
      </div>
    </article>
  );
}

function getAnnualEquivalentMonthlyLabel(plan: PaidBillingPlan) {
  return `soit ${formatBillingPrice(BILLING_PLAN_ANNUAL_PRICES[plan] / 12)} € / mois`;
}

function getCurrentPlanBadgeLabel(interval: BillingInterval | null) {
  if (interval === BILLING_INTERVALS.annual) {
    return 'Actuel · Annuel';
  }

  if (interval === BILLING_INTERVALS.monthly) {
    return 'Actuel · Mensuel';
  }

  return 'Actuel';
}

function getPlanPriceDisplay({
  interval,
  isCurrent,
  isPaidPlan,
  plan,
}: {
  interval: BillingInterval | null;
  isCurrent: boolean;
  isPaidPlan: boolean;
  plan: BillingPlan;
}) {
  if (
    isCurrent &&
    isPaidPlan &&
    interval === BILLING_INTERVALS.annual &&
    plan !== BILLING_PLANS.free
  ) {
    return {
      primary: `${BILLING_PLAN_ANNUAL_PRICES[plan]} €`,
      primarySuffix: '/ an',
      secondary: [getAnnualEquivalentMonthlyLabel(plan)],
    };
  }

  const secondary =
    isPaidPlan && plan !== BILLING_PLANS.free
      ? [
          `ou ${BILLING_PLAN_ANNUAL_PRICES[plan]} € / an`,
          getAnnualEquivalentMonthlyLabel(plan),
        ]
      : [];

  return {
    primary: `${formatBillingPrice(BILLING_PLAN_MONTHLY_PRICES[plan])} €`,
    primarySuffix: '/ mois',
    secondary,
  };
}

function BillingPlanCardAction({
  hasStripeCustomer,
  hasPaidAccess,
  isCurrent,
  isCheckoutActivationPending,
  isPaidPlan,
  isPortalPending,
  onOpenPortal,
  plan,
}: {
  hasStripeCustomer: boolean;
  hasPaidAccess: boolean;
  isCurrent: boolean;
  isCheckoutActivationPending: boolean;
  isPaidPlan: boolean;
  isPortalPending: boolean;
  onOpenPortal: (plan?: PaidBillingPlan) => void;
  plan: BillingPlan;
}) {
  if (isCurrent) {
    return (
      <ActionButton className="w-full" disabled variant="surface">
        Plan actuel
      </ActionButton>
    );
  }

  if (!isPaidPlan) {
    return hasPaidAccess && hasStripeCustomer ? (
      <div className="space-y-2.5">
        <p className="text-xs leading-5 text-muted-foreground">
          Votre abonnement reste actif jusqu’à la fin de la période déjà payée.
        </p>
        <ActionButton
          className="w-full"
          disabled={isPortalPending}
          iconStart={<ExternalLink aria-hidden="true" className="h-4 w-4" />}
          onClick={() => onOpenPortal()}
          variant="subtle"
        >
          Passer au gratuit
        </ActionButton>
      </div>
    ) : (
      <ActionButton className="w-full" disabled variant="surface">
        Inclus gratuitement
      </ActionButton>
    );
  }

  if (hasPaidAccess && hasStripeCustomer) {
    return (
      <ActionButton
        className="w-full"
        disabled={isPortalPending}
        iconStart={<ExternalLink aria-hidden="true" className="h-4 w-4" />}
        onClick={() => onOpenPortal(plan as PaidBillingPlan)}
        variant="primary"
      >
        Passer à {BILLING_PLAN_LABELS[plan]}
      </ActionButton>
    );
  }

  if (isCheckoutActivationPending) {
    return (
      <div className="space-y-2.5">
        <p className="text-xs leading-5 text-muted-foreground">
          Paiement reçu. Patriviz attend la confirmation Stripe avant tout
          nouveau choix de plan.
        </p>
        <ActionButton className="w-full" disabled variant="surface">
          Activation en attente
        </ActionButton>
      </div>
    );
  }

  return (
    <ActionLink
      className="w-full"
      href={`${APP_ROUTES.checkoutPlan}?plan=${plan as PaidBillingPlan}&interval=${BILLING_INTERVALS.annual}`}
      iconStart={<CreditCard aria-hidden="true" className="h-4 w-4" />}
      variant="primary"
    >
      Choisir {BILLING_PLAN_LABELS[plan]}
    </ActionLink>
  );
}
