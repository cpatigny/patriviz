'use client';

import { useActionState, useEffect, useState } from 'react';

import { Archive } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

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
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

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

  useEffect(() => {
    if (state.status === 'success') {
      router.push(APP_ROUTES.dashboardAccounts);
      router.refresh();
      return;
    }

    if (!state.message) {
      return;
    }

    toast.error(state.message);
  }, [router, state.message, state.status]);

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
        <AlertDialogHeader className="items-center text-center">
          <AlertDialogDangerIcon />
          <div className="space-y-2">
            <AlertDialogTitle className="text-lg font-semibold text-white">
              Archiver ce compte ?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
              Ce compte disparaîtra de la liste active. Les positions existantes
              restent conservées si vous devez le consulter plus tard.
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
