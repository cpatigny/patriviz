'use client';

/**
 * @fileoverview Confirmation flow used to delete one existing account
 * transaction.
 */

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Trash2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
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
  deletePortfolioTransactionAction,
  type DeletePortfolioTransactionState,
} from './transaction-actions';

const INITIAL_DELETE_PORTFOLIO_TRANSACTION_STATE: DeletePortfolioTransactionState =
  {
    message: null,
    status: 'idle',
  };

type DeletePortfolioTransactionButtonProps = {
  accountId: string;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  open?: boolean;
  transactionId: string;
  transactionLabel: string;
};

/**
 * Confirmation flow used to delete one existing transaction.
 */
export function DeletePortfolioTransactionButton({
  accountId,
  hideTrigger = false,
  onOpenChange,
  onTransactionDeleted,
  open,
  transactionId,
  transactionLabel,
}: DeletePortfolioTransactionButtonProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    deletePortfolioTransactionAction,
    INITIAL_DELETE_PORTFOLIO_TRANSACTION_STATE,
  );
  const controlled = open !== undefined && onOpenChange !== undefined;
  const requestedOpen = controlled ? open : internalOpen;
  const setRequestedOpen = controlled ? onOpenChange : setInternalOpen;
  const dialogOpen = requestedOpen && state.status !== 'success';

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (state.deletedTransactionId) {
        onTransactionDeleted?.(state.deletedTransactionId);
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
          aria-label={`Supprimer ${transactionLabel}`}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </AlertDialogTrigger>
      ) : null}

      <AlertDialogContent>
        <AlertDialogHeader className="items-center text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center self-center rounded-full bg-[#241315] text-red-500">
            <AlertTriangle aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <AlertDialogTitle className="text-lg font-semibold text-white">
              Supprimer cette opération ?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
              Cette opération sera retirée du compte et n’aura plus d’effet sur
              vos liquidités.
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
            <input type="hidden" name="transactionId" value={transactionId} />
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
