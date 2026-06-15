'use client';

/**
 * @fileoverview Client helper for displaying quota upgrade dialogs from action
 * error states without side effects inside async action reducers.
 */

import { useCallback, useState } from 'react';

import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';

type BillingQuotaDialogActionState = {
  message: string | null;
  status: string;
};

/**
 * Derives an upgrade dialog open state from a server action quota error.
 *
 * @param state Latest action state returned by useActionState.
 * @returns Dialog open state, close handler, and reset callback for a new submit.
 */
export function useBillingQuotaDialogState(
  state: BillingQuotaDialogActionState,
) {
  const [dismissedQuotaMessage, setDismissedQuotaMessage] = useState<
    string | null
  >(null);
  const quotaErrorMessage = getBillingQuotaDialogMessage(state);
  const open =
    quotaErrorMessage !== null && dismissedQuotaMessage !== quotaErrorMessage;

  const onOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setDismissedQuotaMessage(quotaErrorMessage);
      }
    },
    [quotaErrorMessage],
  );
  const resetDismissal = useCallback(() => {
    setDismissedQuotaMessage(null);
  }, []);

  return {
    open,
    onOpenChange,
    resetDismissal,
  };
}

function getBillingQuotaDialogMessage(
  state: BillingQuotaDialogActionState,
): string | null {
  if (state.status !== 'error') {
    return null;
  }

  return isBillingQuotaErrorMessage(state.message) ? state.message : null;
}
