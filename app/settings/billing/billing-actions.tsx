'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, ExternalLink } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Checkbox } from '@/components/ui/checkbox';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { PaidBillingPlan } from '@/lib/billing/billing-plans';

type BillingActionsProps = {
  hasStripeCustomer: boolean;
};

/**
 * Renders client-side billing actions that redirect to Stripe-hosted pages.
 *
 * @param props Stripe customer state for portal availability.
 * @returns Interactive checkout and portal controls.
 */
export function BillingActions({ hasStripeCustomer }: BillingActionsProps) {
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<
    PaidBillingPlan | 'portal' | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(plan: PaidBillingPlan) {
    setPendingPlan(plan);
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
      setPendingPlan(null);
    }
  }

  async function openPortal() {
    setPendingPlan('portal');
    setError(null);

    try {
      const response = await fetch('/api/billing/portal', {
        method: 'POST',
      });
      const body = await response.json();

      if (!response.ok || typeof body.url !== 'string') {
        setError(body.message ?? 'Impossible d’ouvrir le portail Stripe.');
        return;
      }

      window.location.assign(body.url);
    } finally {
      setPendingPlan(null);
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
          disabled={!acceptedTerms || pendingPlan !== null}
          iconStart={<CreditCard aria-hidden="true" className="h-4 w-4" />}
          onClick={() => startCheckout('ESSENTIAL')}
          variant="surface"
        >
          Passer à Essentiel
        </ActionButton>
        <ActionButton
          disabled={!acceptedTerms || pendingPlan !== null}
          iconStart={<CreditCard aria-hidden="true" className="h-4 w-4" />}
          onClick={() => startCheckout('PRO')}
          variant="primary"
        >
          Passer à Pro
        </ActionButton>
        {hasStripeCustomer ? (
          <ActionButton
            disabled={pendingPlan !== null}
            iconStart={<ExternalLink aria-hidden="true" className="h-4 w-4" />}
            onClick={openPortal}
            variant="subtle"
          >
            Gérer mon abonnement
          </ActionButton>
        ) : null}
      </div>

      {error ? <p className="text-app-danger-text text-sm">{error}</p> : null}
    </div>
  );
}
