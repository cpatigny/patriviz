'use client';

import { useActionState } from 'react';
import { Trash2 } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import {
  SensitiveConfirmationField,
  SensitiveConfirmationSubmitButton,
} from '@/components/security/sensitive-confirmation';
import { ActionButton } from '@/components/ui/action';
import {
  AlertDialogCancelButton,
  AlertDialogDangerHeader,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { StatusAlert } from '@/components/ui/status-alert';
import { ACCOUNT_DELETION_CONFIRMATION_TEXT } from '@/lib/auth/account-deletion-policy';
import { getAdminUserDeletionSensitiveAction } from '@/lib/constants/sensitive-actions';

import { useAdminSensitiveActionDialogState } from './admin-sensitive-action-dialog-state';
import {
  deleteAdminUserAction,
  requestAdminUserManagementReauthAction,
  type DeleteAdminUserState,
} from './actions';

const INITIAL_DELETE_ADMIN_USER_STATE: DeleteAdminUserState = {
  message: null,
  status: 'idle',
};

type AdminUserDeleteFormProps = {
  className?: string | undefined;
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  sensitiveActionReturnPath?: string | undefined;
  sensitiveActionReturnValue?: string | undefined;
  shouldAutoOpen?: boolean | undefined;
  userEmail: string | null;
  userId: string;
};

/**
 * Renders the admin-only destructive account deletion flow for a regular user.
 *
 * @param props Target identity and current sensitive-auth state.
 * @returns Guarded deletion dialog with step-up authentication.
 */
export function AdminUserDeleteForm({
  className,
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  userEmail,
  userId,
}: AdminUserDeleteFormProps) {
  const [state, formAction, pending] = useActionState(
    deleteAdminUserAction,
    INITIAL_DELETE_ADMIN_USER_STATE,
  );
  const confirmationLabel = userEmail ?? userId;
  const {
    confirmationState,
    handleOpenChange,
    handleVerificationExpired,
    requestedOpen,
    setRequestedOpen,
  } = useAdminSensitiveActionDialogState({
    closeOnSuccess: false,
    confirmationText: ACCOUNT_DELETION_CONFIRMATION_TEXT,
    sensitiveAuthReady,
    shouldAutoOpen,
    state,
  });
  const reauthReturnValue =
    sensitiveActionReturnValue ?? getAdminUserDeletionSensitiveAction(userId);

  return (
    <SensitiveActionDialog
      open={requestedOpen}
      onOpenChange={handleOpenChange}
      isVerified={sensitiveAuthReady}
      verifiedExpiresAt={sensitiveAuthExpiresAt}
      onVerificationExpired={handleVerificationExpired}
      reauthAction={requestAdminUserManagementReauthAction}
      reauthReturnPath={sensitiveActionReturnPath}
      reauthReturnValue={reauthReturnValue}
      reauthDescription={
        <>
          Confirmez votre identité avant de supprimer définitivement{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>
          .
        </>
      }
      trigger={
        <ActionButton
          className={className}
          onClick={() => setRequestedOpen(true)}
          type="button"
          variant="destructive"
          size="compact"
          iconStart={<Trash2 aria-hidden="true" className="h-4 w-4" />}
        >
          Supprimer le compte
        </ActionButton>
      }
    >
      <AlertDialogDangerHeader
        title="Supprimer définitivement ce compte ?"
        description={
          <>
            Les données patrimoniales, paramètres fiscaux, imports, sessions et
            comptes OAuth de{' '}
            <span className="font-medium text-zinc-200">
              {confirmationLabel}
            </span>{' '}
            seront supprimés ou anonymisés.
          </>
        }
      />

      <form action={formAction} className="mt-5 space-y-5">
        <input type="hidden" name="userId" value={userId} />

        <div className="border-app-danger-surface-hover bg-app-danger-icon-surface text-app-danger-text rounded-xl border px-4 py-3 text-sm leading-6">
          Cette action est définitive. Vérifiez que la demande RGPD est légitime
          et que l’identité du demandeur a été contrôlée.
        </div>

        <SensitiveConfirmationField
          confirmationState={confirmationState}
          inputId={`delete-admin-user-confirmation-${userId}`}
          label={`Saisissez ${ACCOUNT_DELETION_CONFIRMATION_TEXT}`}
          showExactTextHelp
          text={ACCOUNT_DELETION_CONFIRMATION_TEXT}
        />

        {state.status === 'error' && state.message ? (
          <StatusAlert
            className="rounded-xl !px-3 !py-3"
            variant="error"
            description={state.message}
          />
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <SensitiveConfirmationSubmitButton
            variant="destructive"
            className="w-full sm:w-auto"
            confirmationState={confirmationState}
            pending={pending}
            iconStart={<Trash2 aria-hidden="true" className="h-4 w-4" />}
          >
            {pending ? 'Suppression...' : 'Supprimer définitivement'}
          </SensitiveConfirmationSubmitButton>
        </AlertDialogFooter>
      </form>
    </SensitiveActionDialog>
  );
}
