import Link from 'next/link';
import { Circle } from 'lucide-react';

import {
  BILLING_INTERVALS,
  BILLING_PLAN_ANNUAL_PRICES,
  BILLING_PLAN_LABELS,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLANS,
  formatBillingPrice,
  type BillingInterval,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { APP_ROUTES } from '@/lib/constants/routes';

type CheckoutPlanSelectorProps = {
  selectedInterval: BillingInterval;
  selectedPlan: PaidBillingPlan;
};

const SELECTABLE_PLANS = [BILLING_PLANS.essential, BILLING_PLANS.pro] as const;

/**
 * Renders the paid-plan and billing-interval selectors used before Stripe
 * Checkout.
 *
 * @param props Currently selected paid plan and billing interval.
 * @returns Selectable paid plan and billing interval options.
 */
export function CheckoutPlanSelector({
  selectedInterval,
  selectedPlan,
}: CheckoutPlanSelectorProps) {
  return (
    <div className="space-y-5">
      <section aria-labelledby="checkout-plan-heading" className="space-y-3">
        <h2
          id="checkout-plan-heading"
          className="text-sm font-semibold text-foreground"
        >
          Choisissez votre formule
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {SELECTABLE_PLANS.map((plan) => (
            <PlanSelectorLink
              key={plan}
              description={`${formatBillingPrice(
                BILLING_PLAN_MONTHLY_PRICES[plan],
              )} € / mois`}
              href={getCheckoutPlanHref(plan, selectedInterval)}
              isSelected={selectedPlan === plan}
              label={BILLING_PLAN_LABELS[plan]}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="checkout-billing-heading" className="space-y-3">
        <h2
          id="checkout-billing-heading"
          className="text-sm font-semibold text-foreground"
        >
          Facturation
        </h2>
        <div className="grid w-full grid-cols-2 gap-1 rounded-[0.875rem] border border-border bg-background p-1 max-[30rem]:grid-cols-1 dark:bg-card">
          <BillingIntervalLink
            href={getCheckoutPlanHref(selectedPlan, BILLING_INTERVALS.monthly)}
            isSelected={selectedInterval === BILLING_INTERVALS.monthly}
            label="Mensuel"
          />
          <BillingIntervalLink
            badge={getAnnualSavingsLabel(selectedPlan)}
            href={getCheckoutPlanHref(selectedPlan, BILLING_INTERVALS.annual)}
            isSelected={selectedInterval === BILLING_INTERVALS.annual}
            label="Annuel"
          />
        </div>
      </section>
    </div>
  );
}

function PlanSelectorLink({
  description,
  href,
  isSelected,
  label,
}: {
  description: string;
  href: string;
  isSelected: boolean;
  label: string;
}) {
  return (
    <Link
      aria-current={isSelected ? 'true' : undefined}
      className={`flex items-center justify-between gap-4 rounded-[1rem] border px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 ${
        isSelected
          ? 'border-app-divider-accent-strong bg-app-accent-muted text-foreground focus-visible:ring-[var(--app-action-primary-ring)]'
          : 'border-border bg-background text-foreground hover:border-app-border-hover hover:bg-muted focus-visible:ring-ring/30 dark:bg-card'
      }`}
      href={href}
      scroll={false}
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {description}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
          isSelected
            ? 'border-accent bg-accent text-background'
            : 'border-border text-transparent'
        }`}
      >
        <Circle className="h-2 w-2 fill-current" />
      </span>
    </Link>
  );
}

function BillingIntervalLink({
  badge,
  href,
  isSelected,
  label,
}: {
  badge?: string;
  href: string;
  isSelected: boolean;
  label: string;
}) {
  return (
    <Link
      aria-current={isSelected ? 'true' : undefined}
      className={`flex min-w-0 items-center justify-center gap-2 rounded-[0.625rem] px-3 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 max-[30rem]:justify-between ${
        isSelected
          ? 'bg-app-accent-muted text-foreground focus-visible:ring-[var(--app-action-primary-ring)]'
          : 'text-foreground hover:bg-muted focus-visible:ring-ring/30'
      }`}
      href={href}
      scroll={false}
    >
      <span className="shrink-0 text-sm font-semibold">{label}</span>
      {badge ? (
        <span className="min-w-0 truncate rounded-full border border-app-divider-accent-soft bg-background px-2 py-0.5 text-[0.7rem] font-medium text-accent dark:bg-card">
          {badge}
        </span>
      ) : null}
    </Link>
  );
}

function getAnnualSavingsLabel(plan: PaidBillingPlan) {
  return `Économisez ${formatBillingPrice(getAnnualSavings(plan))} €`;
}

function getAnnualSavings(plan: PaidBillingPlan) {
  return (
    BILLING_PLAN_MONTHLY_PRICES[plan] * 12 - BILLING_PLAN_ANNUAL_PRICES[plan]
  );
}

function getCheckoutPlanHref(plan: PaidBillingPlan, interval: BillingInterval) {
  const params = new URLSearchParams({
    interval,
    plan,
  });

  return `${APP_ROUTES.checkoutPlan}?${params.toString()}`;
}
