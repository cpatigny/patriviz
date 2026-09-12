'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Checkbox } from '@/components/ui/checkbox';
import type {
  BillingInterval,
  PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { SERVICE_CONSENT_NOTICE } from '@/lib/billing/service-consent-copy';
import { APP_ROUTES } from '@/lib/constants/routes';
import { readJsonObjectResponse } from '@/lib/http/read-json-object-response';

type CheckoutPlanActionsProps = {
  billingInterval: BillingInterval;
  plan: PaidBillingPlan;
  requiresLegalAcceptance: boolean;
};

/**
 * Renders the final paid-plan confirmation controls before Stripe Checkout.
 *
 * @param props Selected paid plan and legal acceptance state.
 * @returns Separate terms and immediate-service consent before Stripe Checkout.
 */
export function CheckoutPlanActions({
  billingInterval,
  plan,
  requiresLegalAcceptance,
}: CheckoutPlanActionsProps) {
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [immediateServiceConsent, setImmediateServiceConsent] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout() {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch('/api/billing/checkout', {
        body: JSON.stringify({
          ...(requiresLegalAcceptance ? { acceptedTerms } : {}),
          billingInterval,
          immediateServiceConsent,
          plan,
        }),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      });
      const body = await readJsonObjectResponse(response);

      if (!response.ok || typeof body.url !== 'string') {
        setError(
          typeof body.message === 'string'
            ? body.message
            : 'Impossible d’ouvrir le paiement Stripe.',
        );
        return;
      }

      window.location.assign(body.url);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {requiresLegalAcceptance ? (
        <label className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
          <Checkbox
            checked={acceptedTerms}
            onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
            aria-label="Accepter les conditions avant paiement"
            className="mt-1"
          />
          <span>
            J’ai lu et j’accepte les{' '}
            <Link className="text-foreground underline" href={APP_ROUTES.terms}>
              Conditions générales d’utilisation
            </Link>
            , les{' '}
            <Link
              className="text-foreground underline"
              href={APP_ROUTES.subscriptionTerms}
            >
              Conditions générales de vente
            </Link>{' '}
            et la{' '}
            <Link
              className="text-foreground underline"
              href={APP_ROUTES.privacy}
            >
              Politique de confidentialité
            </Link>{' '}
            de Patriviz.
          </span>
        </label>
      ) : null}

      <label className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
        <Checkbox
          checked={immediateServiceConsent}
          onCheckedChange={(checked) =>
            setImmediateServiceConsent(checked === true)
          }
          aria-label="Demander l’exécution immédiate de l’abonnement"
          className="mt-1"
        />
        <span>{SERVICE_CONSENT_NOTICE}</span>
      </label>

      <div>
        <ActionButton
          className="w-full sm:w-auto"
          disabled={
            (requiresLegalAcceptance && !acceptedTerms) ||
            !immediateServiceConsent ||
            isPending
          }
          iconStart={<CreditCard aria-hidden="true" className="h-4 w-4" />}
          onClick={startCheckout}
          variant="primary"
        >
          Continuer vers le paiement
        </ActionButton>
      </div>

      {error ? <p className="text-app-danger-text text-sm">{error}</p> : null}
    </div>
  );
}
