'use client';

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
} from '@/components/ui/alert-dialog';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { cn } from '@/lib/utils';

import {
  removeAllowlistEntryAction,
  type RemoveAllowlistEntryState,
} from './actions';

const INITIAL_REMOVE_ALLOWLIST_ENTRY_STATE: RemoveAllowlistEntryState = {
  message: null,
  status: 'idle',
};

type RemoveAllowlistEntryButtonProps = {
  entryId: string;
};

/**
 * Client-side remove button for a single allowlist row.
 */
export function RemoveAllowlistEntryButton({
  entryId,
}: RemoveAllowlistEntryButtonProps) {
  const { refresh } = useRouter();
  const [requestedOpen, setRequestedOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    removeAllowlistEntryAction,
    INITIAL_REMOVE_ALLOWLIST_ENTRY_STATE,
  );
  const open = requestedOpen && state.status !== 'success';

  useActionStateFeedback(state, {
    onSuccess: () => {
      refresh();
    },
    showErrorToast: true,
  });

  return (
    <AlertDialog open={open} onOpenChange={setRequestedOpen}>
      <>
        <button
          type="button"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-app-danger-surface text-app-danger-text transition-colors hover:bg-app-danger-surface-hover hover:text-app-danger-text-hover sm:hidden"
          aria-label="Supprimer cette adresse autorisée"
          onClick={() => setRequestedOpen(true)}
        >
          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
        <ActionButton
          type="button"
          variant="destructive"
          size="compact"
          className="hidden sm:inline-flex"
          onClick={() => setRequestedOpen(true)}
          iconStart={<Trash2 aria-hidden="true" className="h-4 w-4" />}
        >
          Supprimer
        </ActionButton>
      </>

      <AlertDialogContent>
        <AlertDialogHeader className="items-center text-center">
          <AlertDialogDangerIcon />
          <div className="space-y-2">
            <AlertDialogTitle className="text-lg font-semibold text-white">
              Supprimer cette adresse autorisée ?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
              Cette adresse ne pourra plus se connecter à Patriviz lors de sa
              prochaine connexion. Les sessions déjà ouvertes restent actives.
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
            <input type="hidden" name="entryId" value={entryId} />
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
