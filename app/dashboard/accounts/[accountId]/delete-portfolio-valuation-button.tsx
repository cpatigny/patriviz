'use client';

/**
 * @fileoverview Confirmation flow used to delete one existing manual
 * valuation snapshot.
 */

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDangerIcon,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { cn } from '@/lib/utils';

import { preserveAccountDetailTabBeforeRefresh } from './account-detail-tab-persistence';
import {
  deletePortfolioValuationSnapshotAction,
  type DeletePortfolioValuationState,
} from './valuation-actions';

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
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    deletePortfolioValuationSnapshotAction,
    INITIAL_DELETE_PORTFOLIO_VALUATION_STATE,
  );
  const controlled = open !== undefined && onOpenChange !== undefined;
  const requestedOpen = controlled ? open : internalOpen;
  const setRequestedOpen = controlled ? onOpenChange : setInternalOpen;
  const dialogOpen = requestedOpen && state.status !== 'success';

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (state.deletedSnapshotId) {
        onValuationDeleted?.(state.deletedSnapshotId);
      }

      preserveAccountDetailTabBeforeRefresh();
      router.refresh();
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
        <AlertDialogHeader className="items-center text-center">
          <AlertDialogDangerIcon />
          <div className="space-y-2">
            <AlertDialogTitle className="text-lg font-semibold text-white">
              Supprimer cette valorisation ?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
              Cette valorisation sera retirée de l&apos;historique de ce compte.
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogClose
            className={cn(
              'inline-flex h-11 items-center justify-center rounded-xl border border-border bg-transparent px-4 text-sm font-medium text-zinc-200 transition-colors hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
            )}
          >
            Annuler
          </AlertDialogClose>

          <form action={formAction}>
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
              {pending ? 'Suppression...' : 'Confirmer'}
            </ActionButton>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
