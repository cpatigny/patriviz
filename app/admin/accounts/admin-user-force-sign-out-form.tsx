'use client';

import { useActionState, useCallback, useState } from 'react';
import { LogOut } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import {
  SensitiveConfirmationField,
  SensitiveConfirmationSubmitButton,
  useSensitiveConfirmationText,
} from '@/components/security/sensitive-confirmation';
import { clearSensitiveActionReturnFromUrl } from '@/components/security/sensitive-action-return';
import { ActionButton } from '@/components/ui/action';
import {
  AlertDialogCancelButton,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
  className?: string | undefined;
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  sensitiveActionReturnPath?: string | undefined;
  sensitiveActionReturnValue?: string | undefined;
  shouldAutoOpen?: boolean | undefined;
  triggerMode?: 'button' | 'menu-item' | undefined;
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
  className,
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  triggerMode = 'menu-item',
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
  const confirmationState = useSensitiveConfirmationText(
    ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT,
  );
  const reauthReturnValue =
    sensitiveActionReturnValue ??
    getAdminUserForceSignOutSensitiveAction(userId);

  useActionStateFeedback(state, {
    onSuccess: () => {
      setRequestedOpen(false);
      confirmationState.resetConfirmation();
      clearSensitiveActionReturnFromUrl();
    },
  });

  const handleOpenChange = (open: boolean) => {
    setRequestedOpen(open);

    if (!open) {
      confirmationState.resetConfirmation();
      clearSensitiveActionReturnFromUrl();
    }
  };
  const handleVerificationExpired = useCallback(() => {
    confirmationState.resetConfirmation();
    clearSensitiveActionReturnFromUrl();
  }, [confirmationState]);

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
          Confirmez votre identité avant de fermer les sessions de{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>
          .
        </>
      }
      trigger={renderForceSignOutTrigger({
        className,
        onOpen: () => setRequestedOpen(true),
        triggerMode,
      })}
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

        <SensitiveConfirmationField
          confirmationState={confirmationState}
          inputId={`force-sign-out-confirmation-${userId}`}
          label={`Saisissez ${ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}`}
          text={ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}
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
            variant="surface"
            className="w-full sm:w-auto"
            confirmationState={confirmationState}
            pending={pending}
            iconStart={<LogOut aria-hidden="true" className="h-4 w-4" />}
          >
            {pending ? 'Déconnexion...' : 'Déconnecter'}
          </SensitiveConfirmationSubmitButton>
        </AlertDialogFooter>
      </form>
    </SensitiveActionDialog>
  );
}

function renderForceSignOutTrigger({
  className,
  onOpen,
  triggerMode,
}: {
  className?: string | undefined;
  onOpen: () => void;
  triggerMode: 'button' | 'menu-item';
}) {
  const icon = <LogOut aria-hidden="true" className="h-4 w-4" />;

  if (triggerMode === 'button') {
    return (
      <ActionButton
        className={className}
        onClick={onOpen}
        type="button"
        variant="surface"
        size="compact"
        iconStart={icon}
      >
        Déconnecter
      </ActionButton>
    );
  }

  return (
    <RowActionsMenuItem className="w-full" onClick={onOpen} icon={icon}>
      Déconnecter
    </RowActionsMenuItem>
  );
}
