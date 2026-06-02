/**
 * @fileoverview Billing banner for subscriptions scheduled to end.
 */

import { StatusAlert } from '@/components/ui/status-alert';
import { BillingPortalButton } from './billing-portal-button';

/**
 * Shows the scheduled cancellation state and links the user to Stripe.
 *
 * @param props Formatted plan and expiration copy.
 * @returns Warning banner with a Stripe portal action.
 */
export function BillingCancellationBanner({
  expiresOnLabel,
  planLabel,
}: {
  expiresOnLabel: string;
  planLabel: string;
}) {
  return (
    <StatusAlert
      action={
        <BillingPortalButton
          buttonClassName="w-fit border-app-warning-border bg-app-warning-surface-hover text-app-warning-text shadow-none hover:border-app-warning-text/60 hover:bg-app-warning-border/20 hover:text-app-warning-text-hover focus-visible:ring-app-warning-text/25"
          className="sm:items-start"
          label="Conserver mon abonnement"
        />
      }
      description={`Votre plan ${planLabel} reste actif jusqu’au ${expiresOnLabel}. Après cette date, les limites gratuites s’appliqueront automatiquement.`}
      title="Abonnement programmé pour annulation"
      variant="warning"
    />
  );
}
