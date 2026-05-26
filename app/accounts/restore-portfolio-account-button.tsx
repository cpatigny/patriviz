'use client';

/**
 * @fileoverview Button used to restore one archived investment account.
 */

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCcw } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  restorePortfolioAccountAction,
  type RestorePortfolioAccountState,
} from './actions';

const INITIAL_RESTORE_PORTFOLIO_ACCOUNT_STATE: RestorePortfolioAccountState = {
  message: null,
  status: 'idle',
};

export type RestorePortfolioAccountButtonProps = {
  accountId: string;
  size?: 'compact' | 'default';
};

/**
 * Restores one archived account and refreshes the current route after success.
 *
 * @param accountId Archived account identifier.
 * @param size Button size variant.
 * @returns Restore form button.
 */
export function RestorePortfolioAccountButton({
  accountId,
  size = 'compact',
}: RestorePortfolioAccountButtonProps) {
  const { refresh } = useRouter();
  const [state, formAction, pending] = useActionState(
    restorePortfolioAccountAction,
    INITIAL_RESTORE_PORTFOLIO_ACCOUNT_STATE,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      refresh();
    },
    showErrorToast: true,
  });

  return (
    <form action={formAction}>
      <input type="hidden" name="accountId" value={accountId} />
      <ActionButton
        type="submit"
        variant="surface"
        size={size}
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        {pending ? 'Restauration…' : 'Restaurer'}
      </ActionButton>
    </form>
  );
}
