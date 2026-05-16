'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, RotateCcw } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDangerHeader,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import {
  archivePortfolioPositionAction,
  restorePortfolioPositionAction,
  type ArchivePortfolioPositionState,
} from '../_actions/actions';
import { preserveAccountDetailTabBeforeRefresh } from './account-detail-tab-persistence';

const INITIAL_ARCHIVE_PORTFOLIO_POSITION_STATE: ArchivePortfolioPositionState =
  {
    message: null,
    status: 'idle',
  };

type ArchivePortfolioPositionButtonProps = {
  accountId: string;
  archived?: boolean;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  open?: boolean;
  positionId: string;
  positionLabel: string;
};

/**
 * Archives or restores one position without deleting its financial history.
 */
export function ArchivePortfolioPositionButton({
  accountId,
  archived = false,
  hideTrigger = false,
  onOpenChange,
  onPositionUpdated,
  open,
  positionId,
  positionLabel,
}: ArchivePortfolioPositionButtonProps) {
  const { refresh } = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    archived ? restorePortfolioPositionAction : archivePortfolioPositionAction,
    INITIAL_ARCHIVE_PORTFOLIO_POSITION_STATE,
  );
  const controlled = open !== undefined && onOpenChange !== undefined;
  const requestedOpen = controlled ? open : internalOpen;
  const setRequestedOpen = controlled ? onOpenChange : setInternalOpen;
  const dialogOpen = requestedOpen && state.status !== 'success';

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (state.position) {
        onPositionUpdated?.(state.position);
      }

      if (!onPositionUpdated) {
        preserveAccountDetailTabBeforeRefresh();
        refresh();
      }
    },
    showErrorToast: true,
  });

  if (archived) {
    return (
      <RestorePositionForm
        accountId={accountId}
        formAction={formAction}
        pending={pending}
        positionId={positionId}
      />
    );
  }

  return (
    <AlertDialog open={dialogOpen} onOpenChange={setRequestedOpen}>
      {!hideTrigger ? (
        <ActionButton
          type="button"
          size="compact"
          variant="surface"
          onClick={() => setRequestedOpen(true)}
          iconStart={<Archive aria-hidden="true" className="h-4 w-4" />}
        >
          Archiver
        </ActionButton>
      ) : null}

      <AlertDialogContent>
        <AlertDialogDangerHeader
          title="Archiver cette position ?"
          description={
            <>
              {positionLabel} sera masquée des positions suivies. Les opérations
              et valorisations restent conservées dans l’historique.
            </>
          }
        />

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>

          <form action={formAction}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="positionId" value={positionId} />
            <ActionButton
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={pending}
              iconStart={
                pending ? (
                  <LoadingSpinner className="text-red-200" />
                ) : (
                  <Archive aria-hidden="true" className="h-4 w-4" />
                )
              }
            >
              {pending ? 'Archivage...' : 'Confirmer'}
            </ActionButton>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RestorePositionForm({
  accountId,
  formAction,
  pending,
  positionId,
}: {
  accountId: string;
  formAction: (payload: FormData) => void;
  pending: boolean;
  positionId: string;
}) {
  return (
    <form action={formAction}>
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="positionId" value={positionId} />
      <ActionButton
        type="submit"
        size="compact"
        variant="surface"
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        {pending ? 'Restauration...' : 'Restaurer'}
      </ActionButton>
    </form>
  );
}
