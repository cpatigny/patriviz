'use client';

/**
 * @fileoverview Billing banner for subscriptions scheduled to end.
 */

import { useState } from 'react';

import { ExternalLink } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { StatusAlert } from '@/components/ui/status-alert';
import { readJsonObjectResponse } from '@/lib/http/read-json-object-response';

const BILLING_PORTAL_ENDPOINT = '/api/billing/portal';

/**
 * Shows the scheduled cancellation state and links the user to Stripe.
 *
 * @param props Formatted plan and expiration copy.
 * @returns Warning banner with a Stripe portal action.
 */
export function BillingCancellationBanner({
  expiresOnLabel,
  planLabel,
  redirectToPortal = (url) => window.location.assign(url),
}: {
  expiresOnLabel: string;
  planLabel: string;
  redirectToPortal?: (url: string) => void;
}) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openBillingPortal() {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch(BILLING_PORTAL_ENDPOINT, {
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

      redirectToPortal(body.url);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <StatusAlert
      action={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <ActionButton
            className="w-fit border-app-warning-border bg-app-warning-surface-hover text-app-warning-text shadow-none hover:border-app-warning-text/60 hover:bg-app-warning-border/20 hover:text-app-warning-text-hover focus-visible:ring-app-warning-text/25"
            disabled={isPending}
            iconStart={<ExternalLink aria-hidden="true" className="h-4 w-4" />}
            onClick={openBillingPortal}
            size="compact"
            variant="surface"
          >
            {isPending ? 'Ouverture…' : 'Conserver mon abonnement'}
          </ActionButton>
          {error ? (
            <p className="text-sm text-app-danger-text">{error}</p>
          ) : null}
        </div>
      }
      description={`Votre plan ${planLabel} reste actif jusqu’au ${expiresOnLabel}. Après cette date, les limites gratuites s’appliqueront automatiquement.`}
      title="Abonnement programmé pour annulation"
      variant="warning"
    />
  );
}
