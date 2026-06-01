'use client';

/**
 * @fileoverview Billing banner for subscriptions scheduled to end.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Undo2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { StatusAlert } from '@/components/ui/status-alert';
import { readJsonObjectResponse } from '@/lib/http/read-json-object-response';

const RESUME_SUBSCRIPTION_ENDPOINT = '/api/billing/subscription/resume';

/**
 * Shows the scheduled cancellation state and lets the user undo it.
 *
 * @param props Formatted plan and expiration copy.
 * @returns Warning banner with a resume action.
 */
export function BillingCancellationBanner({
  expiresOnLabel,
  planLabel,
}: {
  expiresOnLabel: string;
  planLabel: string;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resumeSubscription() {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch(RESUME_SUBSCRIPTION_ENDPOINT, {
        method: 'POST',
      });
      const body = await readJsonObjectResponse(response);

      if (!response.ok) {
        setError(
          typeof body.message === 'string'
            ? body.message
            : 'Impossible de réactiver l’abonnement.',
        );
        return;
      }

      router.refresh();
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
            iconStart={<Undo2 aria-hidden="true" className="h-4 w-4" />}
            onClick={resumeSubscription}
            size="compact"
            variant="surface"
          >
            {isPending ? 'Réactivation…' : 'Ne pas annuler'}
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
