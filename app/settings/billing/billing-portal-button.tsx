'use client';

/**
 * @fileoverview Stripe Customer Portal entry point for billing settings.
 */

import { useState } from 'react';

import { ExternalLink } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { readJsonObjectResponse } from '@/lib/http/read-json-object-response';
import { cn } from '@/lib/utils';

const BILLING_PORTAL_ENDPOINT = '/api/billing/portal';

type BillingPortalButtonProps = {
  buttonClassName?: string;
  className?: string;
  label?: string;
  redirectToPortal?: (url: string) => void;
  size?: 'compact' | 'default';
  variant?: 'primary' | 'subtle' | 'surface';
};

/**
 * Opens the generic Stripe Customer Portal for subscription management.
 *
 * @param props Optional styling, label, and redirect adapter for tests.
 * @returns Button that redirects the user to the Stripe Customer Portal.
 */
export function BillingPortalButton({
  buttonClassName,
  className,
  label = 'Gérer mon abonnement',
  redirectToPortal = (url) => window.location.assign(url),
  size = 'compact',
  variant = 'surface',
}: BillingPortalButtonProps) {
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
    <div className={cn('flex flex-col gap-2', className)}>
      <ActionButton
        className={buttonClassName}
        disabled={isPending}
        iconStart={<ExternalLink aria-hidden="true" className="h-4 w-4" />}
        onClick={openBillingPortal}
        size={size}
        variant={variant}
      >
        {isPending ? 'Ouverture…' : label}
      </ActionButton>
      {error ? <p className="text-sm text-app-danger-text">{error}</p> : null}
    </div>
  );
}
