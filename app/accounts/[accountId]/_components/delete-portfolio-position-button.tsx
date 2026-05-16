'use client';

import { useActionState, useState } from 'react';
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
import { StatusAlert } from '@/components/ui/status-alert';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  deletePortfolioPositionAction,
  type DeletePortfolioPositionState,
} from '../_actions/actions';

const INITIAL_DELETE_PORTFOLIO_POSITION_STATE: DeletePortfolioPositionState = {
  message: null,
  status: 'idle',
};

type DeletePortfolioPositionButtonProps = {
  accountId: string;
  hasLinkedHistory?: boolean;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  open?: boolean;
  positionId: string;
  positionLabel: string;
};

/**
 * Confirmation flow used to delete one manual position.
 */
export function DeletePortfolioPositionButton({
  accountId,
  hasLinkedHistory = false,
  hideTrigger = false,
  onOpenChange,
  onPositionDeleted,
  open,
  positionId,
  positionLabel,
}: DeletePortfolioPositionButtonProps) {
  const { refresh } = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    deletePortfolioPositionAction,
    INITIAL_DELETE_PORTFOLIO_POSITION_STATE,
  );
  const controlled = open !== undefined && onOpenChange !== undefined;
  const requestedOpen = controlled ? open : internalOpen;
  const setRequestedOpen = controlled ? onOpenChange : setInternalOpen;
  const dialogOpen = requestedOpen && state.status !== 'success';

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (state.deletedPositionId) {
        onPositionDeleted?.(state.deletedPositionId);
      }

      if (!onPositionDeleted) {
        refresh();
      }
    },
    showErrorToast: true,
  });

  return (
    <AlertDialog open={dialogOpen} onOpenChange={setRequestedOpen}>
      {!hideTrigger ? (
        <AlertDialogTrigger
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white"
          aria-label={`Supprimer ${positionLabel}`}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </AlertDialogTrigger>
      ) : null}

      <AlertDialogContent>
        <AlertDialogDangerHeader
          title="Supprimer cette position ?"
          description="Cette ligne manuelle sera retirée du compte. Vous pourrez la recréer plus tard si nécessaire."
        />

        {hasLinkedHistory ? (
          <StatusAlert
            variant="warning"
            title="Suppression impossible"
            description="Supprimez d’abord les opérations et valorisations liées à cette position."
            className="mt-5 rounded-xl !px-4 !py-4"
          />
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>

          <form action={formAction}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="positionId" value={positionId} />
            <ActionButton
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={pending || hasLinkedHistory}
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
