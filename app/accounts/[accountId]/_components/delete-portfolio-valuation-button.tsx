'use client';

/**
 * @fileoverview Confirmation flow used to delete one existing manual
 * valuation snapshot.
 */

import { useActionState, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDangerHeader,
  AlertDialogFooter,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  deletePortfolioValuationSnapshotAction,
  type DeletePortfolioValuationState,
} from '../_actions/valuation-actions';
import { useValuationClientSlowTiming } from '../_hooks/use-valuation-client-slow-timing';

const INITIAL_DELETE_PORTFOLIO_VALUATION_STATE: DeletePortfolioValuationState =
  {
    message: null,
    status: 'idle',
  };

type DeletePortfolioValuationButtonProps = {
  accountId: string;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  onValuationDeleted?: ((snapshotId: string) => void) | undefined;
  open?: boolean;
  snapshotId: string;
  snapshotLabel: string;
};

/**
 * Confirmation flow used to delete one existing valuation snapshot.
 */
export function DeletePortfolioValuationButton({
  accountId,
  hideTrigger = false,
  onOpenChange,
  onValuationDeleted,
  open,
  snapshotId,
  snapshotLabel,
}: DeletePortfolioValuationButtonProps) {
  const { refresh } = useRouter();
  const [, startTransition] = useTransition();
  const [internalOpen, setInternalOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    deletePortfolioValuationSnapshotAction,
    INITIAL_DELETE_PORTFOLIO_VALUATION_STATE,
  );
  const slowTiming = useValuationClientSlowTiming(
    'delete',
    pending,
    state.status,
  );
  const controlled = open !== undefined && onOpenChange !== undefined;
  const requestedOpen = controlled ? open : internalOpen;
  const setRequestedOpen = controlled ? onOpenChange : setInternalOpen;
  const dialogOpen = requestedOpen && state.status !== 'success';

  useActionStateFeedback(state, {
    onSuccess: () => {
      slowTiming.markOnSuccess();
      slowTiming.markCloseRequested();
      setRequestedOpen(false);
      startTransition(() => {
        slowTiming.markOptimisticStart();

        if (state.deletedSnapshotId) {
          onValuationDeleted?.(state.deletedSnapshotId);
        }

        slowTiming.markOptimisticEnd();
        slowTiming.markRefreshStarted();
        refresh();
      });
    },
    showErrorToast: true,
  });

  return (
    <AlertDialog open={dialogOpen} onOpenChange={setRequestedOpen}>
      {!hideTrigger ? (
        <AlertDialogTrigger
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white"
          aria-label={`Supprimer la valorisation de ${snapshotLabel}`}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </AlertDialogTrigger>
      ) : null}

      <AlertDialogContent>
        <AlertDialogDangerHeader
          title="Supprimer cette valorisation ?"
          description="Cette valorisation sera retirée de l'historique de ce compte."
        />

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>

          <form action={formAction} onSubmit={slowTiming.markSubmit}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="snapshotId" value={snapshotId} />
            <ActionButton
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={pending}
              iconStart={
                pending ? (
                  <LoadingSpinner className="text-red-200" />
                ) : (
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                )
              }
            >
              {pending ? 'Suppression…' : 'Confirmer'}
            </ActionButton>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
