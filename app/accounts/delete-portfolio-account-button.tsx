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
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDangerHeader,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import { APP_ROUTES } from '@/lib/constants/routes';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  deletePortfolioAccountAction,
  type DeletePortfolioAccountState,
} from './actions';

const INITIAL_DELETE_PORTFOLIO_ACCOUNT_STATE: DeletePortfolioAccountState = {
  message: null,
  status: 'idle',
};

const ARCHIVED_ACCOUNTS_ROUTE = `${APP_ROUTES.accounts}?status=archived`;

export type DeletePortfolioAccountButtonProps = {
  accountId: string;
  accountName: string;
  hasLinkedData: boolean;
  redirectToArchivedAccounts?: boolean;
  showLinkedDataWarning?: boolean;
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
 * @param showLinkedDataWarning Whether the button should render its own linked
 * data warning below the trigger.
 * @param size Button size variant.
 * @returns Permanent deletion confirmation trigger and dialog.
 */
export function DeletePortfolioAccountButton({
  accountId,
  accountName,
  hasLinkedData,
  redirectToArchivedAccounts = false,
  showLinkedDataWarning = true,
  size = 'compact',
}: DeletePortfolioAccountButtonProps) {
  const { push, refresh } = useRouter();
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
        push(ARCHIVED_ACCOUNTS_ROUTE);
      }

      refresh();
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
    <div className="flex flex-col items-start gap-3">
      <AlertDialog open={requestedOpen} onOpenChange={handleOpenChange}>
        <DeleteAccountTrigger
          disabled={hasLinkedData || refreshing}
          onClick={() => setRequestedOpen(true)}
          refreshing={refreshing}
          size={size}
        />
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
          <AlertDialogDangerHeader
            title="Supprimer définitivement ce compte ?"
            description="Cette action est définitive. Pour confirmer, saisissez le nom exact du compte."
          />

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
              <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>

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
                {finalizing ? 'Suppression…' : 'Supprimer'}
              </ActionButton>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>

      {hasLinkedData && showLinkedDataWarning ? (
        <DeletePortfolioAccountLinkedDataWarning className="max-w-sm" />
      ) : null}
    </div>
  );
}

function DeleteAccountTrigger({
  disabled,
  onClick,
  refreshing,
  size,
}: {
  disabled: boolean;
  onClick: () => void;
  refreshing: boolean;
  size: DeletePortfolioAccountButtonProps['size'];
}) {
  return (
    <ActionButton
      type="button"
      variant="destructive"
      size={size}
      disabled={disabled}
      onClick={onClick}
      iconStart={
        refreshing ? (
          <LoadingSpinner className="text-red-200" />
        ) : (
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        )
      }
    >
      {refreshing ? 'Mise à jour…' : 'Supprimer définitivement'}
    </ActionButton>
  );
}

/**
 * Explains why permanent account deletion is blocked by retained history.
 *
 * @param className Optional layout constraints from the parent surface.
 * @returns A warning alert for linked account data.
 */
export function DeletePortfolioAccountLinkedDataWarning({
  className,
}: {
  className?: string | undefined;
}) {
  return (
    <StatusAlert
      variant="warning"
      title="Suppression impossible"
      description="Ce compte contient des positions, opérations ou valorisations. Conservez-le archivé pour garder l'historique consultable."
      className={`rounded-xl !px-4 !py-4 ${className ?? ''}`}
    />
  );
}

function confirmationNamesMatch(candidateName: string, accountName: string) {
  return (
    candidateName.trim().toLocaleLowerCase('fr-FR') ===
    accountName.trim().toLocaleLowerCase('fr-FR')
  );
}
