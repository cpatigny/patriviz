'use client';

import { useActionState, useState } from 'react';

import { Archive } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { ActionButton } from '@/components/ui/action';
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDangerHeader,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { APP_ROUTES } from '@/lib/constants/routes';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  archivePortfolioAccountAction,
  type ArchivePortfolioAccountState,
} from './actions';

const INITIAL_ARCHIVE_PORTFOLIO_ACCOUNT_STATE: ArchivePortfolioAccountState = {
  message: null,
  status: 'idle',
};

type ArchivePortfolioAccountButtonProps = {
  accountId: string;
};

/**
 * Confirmation flow used to archive one investment account.
 */
export function ArchivePortfolioAccountButton({
  accountId,
}: ArchivePortfolioAccountButtonProps) {
  const router = useRouter();
  const [requestedOpen, setRequestedOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    archivePortfolioAccountAction,
    INITIAL_ARCHIVE_PORTFOLIO_ACCOUNT_STATE,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      router.push(APP_ROUTES.dashboardAccounts);
      router.refresh();
    },
    showErrorToast: true,
    showSuccessToast: false,
  });

  return (
    <AlertDialog open={requestedOpen} onOpenChange={setRequestedOpen}>
      <ActionButton
        type="button"
        variant="destructive"
        size="compact"
        onClick={() => setRequestedOpen(true)}
        iconStart={<Archive aria-hidden="true" className="h-4 w-4" />}
      >
        Archiver
      </ActionButton>

      <AlertDialogContent>
        <AlertDialogDangerHeader
          title="Archiver ce compte ?"
          description={
            <>
              Ce compte disparaîtra de la liste active. Les positions existantes
              restent conservées si vous devez le consulter plus tard.
            </>
          }
        />

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>

          <form action={formAction}>
            <input type="hidden" name="accountId" value={accountId} />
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
