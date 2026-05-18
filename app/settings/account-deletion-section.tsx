'use client';

/**
 * @fileoverview Sensitive account deletion flow rendered on the settings page.
 */

import { useActionState, useEffect, useState } from 'react';

import { ShieldCheck, Trash2 } from 'lucide-react';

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
import {
  ACCOUNT_DELETION_CONFIRMATION_TEXT,
  isAccountDeletionConfirmationValid,
} from '@/lib/auth/account-deletion-policy';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  deleteCurrentAccountAction,
  requestAccountDeletionReauthAction,
  type DeleteAccountFormState,
} from './actions';

const INITIAL_DELETE_ACCOUNT_STATE: DeleteAccountFormState = {
  confirmationError: null,
  message: null,
  status: 'idle',
};

type AccountDeletionSectionProps = {
  reauthExpiresAt: string | null;
};

/**
 * Renders the account deletion controls and guarded destructive confirmation.
 *
 * @param reauthExpiresAt ISO timestamp when current Google verification
 * expires, or null when no verification is active.
 * @returns Settings sensitive-zone content for account deletion.
 */
export function AccountDeletionSection({
  reauthExpiresAt,
}: AccountDeletionSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [state, formAction, pending] = useActionState(
    deleteCurrentAccountAction,
    INITIAL_DELETE_ACCOUNT_STATE,
  );
  const confirmationInputId = 'account-deletion-confirmation';
  const confirmationHelpId = `${confirmationInputId}-help`;
  const confirmationMatches = isAccountDeletionConfirmationValid(confirmation);
  const reauthExpiresAtMs = reauthExpiresAt
    ? new Date(reauthExpiresAt).getTime()
    : null;
  const isReauthRecent = Boolean(
    reauthExpiresAtMs &&
    Number.isFinite(reauthExpiresAtMs) &&
    now < reauthExpiresAtMs,
  );

  useActionStateFeedback(state, {
    showErrorToast: true,
  });

  useEffect(() => {
    if (!reauthExpiresAtMs || !Number.isFinite(reauthExpiresAtMs)) {
      return;
    }

    const expiresInMs = reauthExpiresAtMs - Date.now();

    if (expiresInMs <= 0) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setNow(Date.now());
      setDialogOpen(false);
      setConfirmation('');
    }, expiresInMs);

    return () => window.clearTimeout(timeoutId);
  }, [reauthExpiresAtMs]);

  const handleOpenChange = (open: boolean) => {
    setDialogOpen(open);

    if (!open) {
      setConfirmation('');
    }
  };

  return (
    <div className="rounded-[1rem] border border-red-500/30 bg-app-danger-icon-surface/55 px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">
            Supprimer mon compte
          </h3>
          <p className="max-w-2xl text-sm leading-6 text-zinc-300">
            Cette action est irréversible. Vos données patrimoniales et vos
            informations personnelles seront supprimées.
          </p>
          {!isReauthRecent ? (
            <p className="text-app-danger-text text-sm leading-6">
              Confirmez d’abord votre identité avec Google avant de lancer la
              suppression.
            </p>
          ) : null}
        </div>

        {!isReauthRecent ? (
          <form action={requestAccountDeletionReauthAction}>
            <ActionButton
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              iconStart={<ShieldCheck aria-hidden="true" className="h-4 w-4" />}
            >
              Confirmer avec Google
            </ActionButton>
          </form>
        ) : (
          <AlertDialog open={dialogOpen} onOpenChange={handleOpenChange}>
            <ActionButton
              type="button"
              variant="destructive"
              onClick={() => setDialogOpen(true)}
              iconStart={<Trash2 aria-hidden="true" className="h-4 w-4" />}
            >
              Supprimer
            </ActionButton>

            <AlertDialogContent>
              <AlertDialogDangerHeader
                title="Supprimer définitivement votre compte ?"
                description="Cette action supprimera vos comptes, positions, opérations, valorisations et paramètres fiscaux. Votre identité sera anonymisée."
              />

              <form action={formAction} className="space-y-5 pt-3">
                <div className="border-app-danger-surface-hover bg-app-danger-icon-surface text-app-danger-text rounded-xl border px-4 py-3 text-sm leading-6">
                  La suppression est définitive. Les données patrimoniales ne
                  pourront pas être restaurées.
                </div>

                <div className="space-y-2 text-left">
                  <FormFieldLabel htmlFor={confirmationInputId} required>
                    Confirmation
                  </FormFieldLabel>
                  <Input
                    id={confirmationInputId}
                    name="confirmation"
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    autoComplete="off"
                    disabled={pending}
                    aria-describedby={confirmationHelpId}
                    aria-invalid={Boolean(state.confirmationError) || undefined}
                  />
                  <p
                    id={confirmationHelpId}
                    className="text-sm leading-6 text-muted-foreground"
                  >
                    Saisissez exactement :{' '}
                    <span className="font-medium text-zinc-200">
                      {ACCOUNT_DELETION_CONFIRMATION_TEXT}
                    </span>
                  </p>
                  {state.confirmationError ? (
                    <p className="text-sm leading-6 text-red-300">
                      {state.confirmationError}
                    </p>
                  ) : null}
                </div>

                <AlertDialogFooter>
                  <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>

                  <ActionButton
                    type="submit"
                    variant="destructive"
                    className="w-full sm:w-auto"
                    disabled={pending || !confirmationMatches}
                    iconStart={
                      pending ? (
                        <LoadingSpinner className="text-red-200" />
                      ) : (
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      )
                    }
                  >
                    {pending ? 'Suppression...' : 'Supprimer définitivement'}
                  </ActionButton>
                </AlertDialogFooter>
              </form>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
}
