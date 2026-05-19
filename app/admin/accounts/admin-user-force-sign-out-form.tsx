'use client';

import { useActionState, useCallback, useState } from 'react';
import { LogOut } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import { clearSensitiveActionReturnFromUrl } from '@/components/security/sensitive-action-return';
import { ActionButton } from '@/components/ui/action';
import {
  AlertDialogCancelButton,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { RowActionsMenuItem } from '@/components/ui/row-actions';
import { StatusAlert } from '@/components/ui/status-alert';
import { ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT } from '@/lib/constants/auth';
import { getAdminUserForceSignOutSensitiveAction } from '@/lib/constants/sensitive-actions';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  forceSignOutAdminUserAction,
  requestAdminUserManagementReauthAction,
  type ForceSignOutAdminUserState,
} from './actions';

const INITIAL_FORCE_SIGN_OUT_ADMIN_USER_STATE: ForceSignOutAdminUserState = {
  message: null,
  status: 'idle',
};

type AdminUserForceSignOutFormProps = {
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  sensitiveActionReturnValue?: string | undefined;
  shouldAutoOpen?: boolean | undefined;
  userEmail: string | null;
  userId: string;
};

/**
 * Renders the force-sign-out action for one admin user row.
 *
 * @param props Target identity and current sensitive-auth state.
 * @returns Menu item trigger plus guarded confirmation dialog.
 */
export function AdminUserForceSignOutForm({
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  userEmail,
  userId,
}: AdminUserForceSignOutFormProps) {
  const [requestedOpen, setRequestedOpen] = useState(
    () => sensitiveAuthReady && shouldAutoOpen,
  );
  const [state, formAction, pending] = useActionState(
    forceSignOutAdminUserAction,
    INITIAL_FORCE_SIGN_OUT_ADMIN_USER_STATE,
  );
  const confirmationLabel = userEmail ?? userId;
  const reauthReturnValue =
    sensitiveActionReturnValue ??
    getAdminUserForceSignOutSensitiveAction(userId);

  useActionStateFeedback(state, {
    onSuccess: () => {
      setRequestedOpen(false);
      clearSensitiveActionReturnFromUrl();
    },
  });

  const handleOpenChange = (open: boolean) => {
    setRequestedOpen(open);

    if (!open) {
      clearSensitiveActionReturnFromUrl();
    }
  };
  const handleVerificationExpired = useCallback(() => {
    clearSensitiveActionReturnFromUrl();
  }, []);

  return (
    <SensitiveActionDialog
      open={requestedOpen}
      onOpenChange={handleOpenChange}
      isVerified={sensitiveAuthReady}
      verifiedExpiresAt={sensitiveAuthExpiresAt}
      onVerificationExpired={handleVerificationExpired}
      reauthAction={requestAdminUserManagementReauthAction}
      reauthReturnValue={reauthReturnValue}
      reauthDescription={
        <>
          Confirmez votre identité avant de fermer les sessions de{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>
          .
        </>
      }
      trigger={
        <RowActionsMenuItem
          className="w-full"
          onClick={() => setRequestedOpen(true)}
          icon={<LogOut aria-hidden="true" className="h-4 w-4" />}
        >
          Déconnecter
        </RowActionsMenuItem>
      }
    >
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-semibold text-white">
          Déconnecter cet utilisateur ?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
          Les sessions ouvertes de{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>{' '}
          seront fermées. Le compte pourra se reconnecter si son statut reste
          actif.
        </AlertDialogDescription>
      </AlertDialogHeader>

      <form action={formAction} className="mt-5 space-y-5">
        <input type="hidden" name="userId" value={userId} />

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor={`force-sign-out-confirmation-${userId}`}
          >
            Saisissez {ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}
          </label>
          <Input
            autoFocus
            autoComplete="off"
            id={`force-sign-out-confirmation-${userId}`}
            name="confirmation"
            placeholder={ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}
            required
          />
        </div>

        {state.status === 'error' && state.message ? (
          <StatusAlert
            className="rounded-xl !px-3 !py-3"
            variant="error"
            description={state.message}
          />
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <ActionButton
            type="submit"
            variant="surface"
            className="w-full sm:w-auto"
            disabled={pending}
            iconStart={
              pending ? (
                <LoadingSpinner />
              ) : (
                <LogOut aria-hidden="true" className="h-4 w-4" />
              )
            }
          >
            {pending ? 'Déconnexion...' : 'Déconnecter'}
          </ActionButton>
        </AlertDialogFooter>
      </form>
    </SensitiveActionDialog>
  );
}
