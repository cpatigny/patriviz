import { StatusAlert } from '@/components/ui/status-alert';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';

/** Display form errors inline unless the dedicated quota dialog handles them. */
export function PortfolioFormErrorAlert({
  alertId,
  state,
}: {
  alertId: string;
  state: { message: string | null; status: 'error' | 'idle' | 'success' };
}) {
  if (
    state.status !== 'error' ||
    !state.message ||
    isBillingQuotaErrorMessage(state.message)
  ) {
    return null;
  }

  return (
    <StatusAlert
      id={alertId}
      className="rounded-xl !px-4 !py-4"
      variant="error"
      description={state.message}
    />
  );
}
