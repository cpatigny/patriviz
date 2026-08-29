'use client';

/** @fileoverview Confirmation flow for deleting one corporate action. */

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';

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

import {
  deletePortfolioCorporateActionAction,
  type PortfolioCorporateActionFormState,
} from '../_actions/corporate-action-actions';

const INITIAL_STATE: PortfolioCorporateActionFormState = {
  message: null,
  status: 'idle',
};

/** Renders a controlled destructive confirmation for a split or regrouping. */
export function DeletePortfolioCorporateActionButton({
  accountId,
  actionId,
  actionLabel,
  onOpenChange,
  open,
}: {
  accountId: string;
  actionId: string;
  actionLabel: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const { refresh } = useRouter();
  const [state, formAction, pending] = useActionState(
    deletePortfolioCorporateActionAction,
    INITIAL_STATE,
  );
  const dialogOpen = open && state.status !== 'success';

  useActionStateFeedback(state, {
    onSuccess: refresh,
    showErrorToast: true,
  });

  return (
    <AlertDialog open={dialogOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogDangerHeader
          title={`Supprimer ce ${actionLabel} ?`}
          description="Les quantités, le prix de revient et les analyses ultérieures seront recalculés. La suppression sera refusée si elle rend l’historique incohérent."
        />
        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <form action={formAction}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="actionId" value={actionId} />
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
