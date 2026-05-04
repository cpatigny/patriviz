'use client';

/**
 * @fileoverview Confirmation button used to permanently delete an empty
 * archived investment account.
 */

import { useActionState, useState } from 'react';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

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
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import { APP_ROUTES } from '@/lib/constants/routes';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { cn } from '@/lib/utils';

import {
  deletePortfolioAccountAction,
  type DeletePortfolioAccountState,
} from './actions';

const INITIAL_DELETE_PORTFOLIO_ACCOUNT_STATE: DeletePortfolioAccountState = {
  message: null,
  status: 'idle',
};

const ARCHIVED_ACCOUNTS_ROUTE = `${APP_ROUTES.dashboardAccounts}?status=archived`;

type DeletePortfolioAccountButtonProps = {
  accountId: string;
  accountName: string;
  hasLinkedData: boolean;
  redirectToArchivedAccounts?: boolean;
  size?: 'compact' | 'default';
};

/**
 * Opens a destructive confirmation flow for an empty archived account.
 *
 * @param accountId Archived account identifier.
 * @param accountName Archived account name required for typed confirmation.
 * @param hasLinkedData Whether existing account data blocks permanent deletion.
 * @param redirectToArchivedAccounts Whether a successful deletion should leave
 * the current detail page.
 * @param size Button size variant.
 * @returns Permanent deletion confirmation trigger and dialog.
 */
export function DeletePortfolioAccountButton({
  accountId,
  accountName,
  hasLinkedData,
  redirectToArchivedAccounts = false,
  size = 'compact',
}: DeletePortfolioAccountButtonProps) {
  const router = useRouter();
  const [requestedOpen, setRequestedOpen] = useState(false);
  const [confirmationName, setConfirmationName] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [state, formAction, pending] = useActionState(
    deletePortfolioAccountAction,
    INITIAL_DELETE_PORTFOLIO_ACCOUNT_STATE,
  );
  const confirmationInputId = `delete-account-confirmation-${accountId}`;
  const confirmationHelpId = `${confirmationInputId}-help`;
  const confirmationMatches = confirmationNamesMatch(
    confirmationName,
    accountName,
  );
  const finalizing = pending || refreshing;

  useActionStateFeedback(state, {
    onError: () => {
      setRefreshing(false);
    },
    onSuccess: () => {
      setRefreshing(true);
      setRequestedOpen(false);
      setConfirmationName('');

      if (redirectToArchivedAccounts) {
        router.push(ARCHIVED_ACCOUNTS_ROUTE);
      }

      router.refresh();
    },
    showErrorToast: true,
  });

  const handleOpenChange = (open: boolean) => {
    setRequestedOpen(open);

    if (!open) {
      setConfirmationName('');
    }
  };

  return (
    <div className="space-y-3">
      {hasLinkedData ? (
        <StatusAlert
          variant="notice"
          title="Suppression impossible"
          description="Ce compte contient des positions, opérations ou valorisations. Conservez-le archivé pour garder l’historique consultable."
          className="rounded-xl !px-4 !py-4"
        />
      ) : null}

      <AlertDialog open={requestedOpen} onOpenChange={handleOpenChange}>
        <ActionButton
          type="button"
          variant="destructive"
          size={size}
          disabled={hasLinkedData || refreshing}
          onClick={() => setRequestedOpen(true)}
          iconStart={
            refreshing ? (
              <LoadingSpinner className="text-red-200" />
            ) : (
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            )
          }
        >
          {refreshing ? 'Mise à jour...' : 'Supprimer définitivement'}
        </ActionButton>
        {refreshing ? (
          <p
            role="status"
            aria-live="polite"
            className="text-sm leading-6 text-muted-foreground"
          >
            Suppression confirmée, actualisation de la liste...
          </p>
        ) : null}

        <AlertDialogContent>
          <AlertDialogHeader className="items-center text-center">
            <AlertDialogDangerIcon />
            <div className="space-y-2">
              <AlertDialogTitle className="text-lg font-semibold text-white">
                Supprimer définitivement ce compte ?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
                Cette action est définitive. Pour confirmer, saisissez le nom
                exact du compte.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <form action={formAction} className="space-y-5 pt-3">
            <input type="hidden" name="accountId" value={accountId} />
            <div className="space-y-2 text-left">
              <FormFieldLabel htmlFor={confirmationInputId} required>
                Nom du compte
              </FormFieldLabel>
              <Input
                id={confirmationInputId}
                name="confirmationName"
                value={confirmationName}
                onChange={(event) => setConfirmationName(event.target.value)}
                autoComplete="off"
                disabled={finalizing}
                aria-describedby={confirmationHelpId}
              />
              <p
                id={confirmationHelpId}
                className="text-sm leading-6 text-muted-foreground"
              >
                Saisissez exactement :{' '}
                <span className="font-medium text-zinc-200">{accountName}</span>
              </p>
            </div>

            <AlertDialogFooter>
              <AlertDialogClose
                className={cn(
                  'inline-flex h-11 items-center justify-center rounded-xl border border-border bg-transparent px-4 text-sm font-medium text-zinc-200 transition-colors hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
                )}
              >
                Annuler
              </AlertDialogClose>

              <ActionButton
                type="submit"
                variant="destructive"
                className="w-full sm:w-auto"
                disabled={finalizing || !confirmationMatches}
                iconStart={
                  finalizing ? (
                    <LoadingSpinner className="text-red-200" />
                  ) : (
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  )
                }
              >
                {finalizing ? 'Suppression...' : 'Supprimer'}
              </ActionButton>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function confirmationNamesMatch(candidateName: string, accountName: string) {
  return (
    candidateName.trim().toLocaleLowerCase('fr-FR') ===
    accountName.trim().toLocaleLowerCase('fr-FR')
  );
}
