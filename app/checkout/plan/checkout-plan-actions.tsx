'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard } from 'lucide-react';

import { ActionButton, ActionLink } from '@/components/ui/action';
import { Checkbox } from '@/components/ui/checkbox';
import {
  BILLING_PLANS,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { APP_ROUTES } from '@/lib/constants/routes';

type CheckoutPlanActionsProps = {
  plan: PaidBillingPlan;
};

/**
 * Renders the final paid-plan confirmation controls before Stripe Checkout.
 *
 * @param props Selected paid plan used for the Checkout Session.
 * @returns Terms acceptance and Stripe Checkout action.
 */
export function CheckoutPlanActions({ plan }: CheckoutPlanActionsProps) {
  const alternativePlan = getAlternativePlan(plan);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout() {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch('/api/billing/checkout', {
        body: JSON.stringify({ acceptedTerms, plan }),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      });
      const body = await response.json();

      if (!response.ok || typeof body.url !== 'string') {
        setError(body.message ?? 'Impossible d’ouvrir le paiement Stripe.');
        return;
      }

      window.location.assign(body.url);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="flex items-start gap-3 text-sm leading-6 text-zinc-300">
        <Checkbox
          checked={acceptedTerms}
          onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
          aria-label="Accepter les conditions avant paiement"
          className="mt-1"
        />
        <span>
          J’accepte les{' '}
          <Link className="text-white underline" href={APP_ROUTES.terms}>
            Conditions d’utilisation
          </Link>{' '}
          et la{' '}
          <Link className="text-white underline" href={APP_ROUTES.privacy}>
            Politique de confidentialité
          </Link>
          .
        </span>
      </label>

      <div className="flex flex-wrap gap-3">
        <ActionButton
          disabled={!acceptedTerms || isPending}
          iconStart={<CreditCard aria-hidden="true" className="h-4 w-4" />}
          onClick={startCheckout}
          variant="primary"
        >
          Continuer vers le paiement
        </ActionButton>
        <ActionLink
          href={`${APP_ROUTES.checkoutPlan}?plan=${alternativePlan.value}`}
          variant="subtle"
        >
          Choisir {alternativePlan.label}
        </ActionLink>
      </div>

      {error ? <p className="text-app-danger-text text-sm">{error}</p> : null}
    </div>
  );
}

function getAlternativePlan(plan: PaidBillingPlan) {
  if (plan === BILLING_PLANS.essential) {
    return {
      label: 'Pro',
      value: BILLING_PLANS.pro,
    };
  }

  return {
    label: 'Essentiel',
    value: BILLING_PLANS.essential,
  };
}
