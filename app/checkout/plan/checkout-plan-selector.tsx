import Link from 'next/link';
import { Circle } from 'lucide-react';

import {
  BILLING_PLAN_LABELS,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLANS,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { APP_ROUTES } from '@/lib/constants/routes';

type CheckoutPlanSelectorProps = {
  selectedPlan: PaidBillingPlan;
};

const SELECTABLE_PLANS = [BILLING_PLANS.essential, BILLING_PLANS.pro] as const;

/**
 * Renders the paid-plan radio-style selector used before Stripe Checkout.
 *
 * @param props Currently selected paid plan.
 * @returns Two selectable paid plan options.
 */
export function CheckoutPlanSelector({
  selectedPlan,
}: CheckoutPlanSelectorProps) {
  return (
    <section
      aria-label="Choisir une formule"
      className="grid gap-3 sm:grid-cols-2"
    >
      {SELECTABLE_PLANS.map((plan) => {
        const isSelected = selectedPlan === plan;

        return (
          <Link
            key={plan}
            aria-current={isSelected ? 'true' : undefined}
            className={`flex items-center justify-between gap-4 rounded-[1rem] border px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 ${
              isSelected
                ? 'border-app-divider-accent-strong bg-app-accent-muted text-foreground focus-visible:ring-[var(--app-action-primary-ring)]'
                : 'border-border bg-background text-foreground hover:border-app-border-hover hover:bg-muted focus-visible:ring-ring/30 dark:bg-card'
            }`}
            href={`${APP_ROUTES.checkoutPlan}?plan=${plan}`}
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold">
                {BILLING_PLAN_LABELS[plan]}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {BILLING_PLAN_MONTHLY_PRICES[plan]} € / mois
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
      })}
    </section>
  );
}
