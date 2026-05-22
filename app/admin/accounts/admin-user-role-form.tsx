'use client';

import { useActionState, useCallback, useState } from 'react';
import { ShieldCheck, ShieldMinus } from 'lucide-react';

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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT,
  USER_ROLES,
  USER_ROLE_LABELS,
} from '@/lib/constants/auth';
import { getAdminUserRoleSensitiveAction } from '@/lib/constants/sensitive-actions';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import type { UserRole } from '@/lib/types/auth';
import { cn } from '@/lib/utils';

import {
  requestAdminUserManagementReauthAction,
  updateAdminUserRoleAction,
  type UpdateAdminUserRoleState,
} from './actions';

const INITIAL_UPDATE_ADMIN_USER_ROLE_STATE: UpdateAdminUserRoleState = {
  message: null,
  status: 'idle',
};

type AdminUserRoleFormProps = {
  adminCount: number;
  className?: string | undefined;
  currentRole: UserRole;
  currentUserId: string;
  currentUserRole: UserRole;
  helperDisplay?: 'inline' | 'tooltip';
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
 * Renders the role-management action for one admin user row.
 *
 * @param props Current row identity, current admin id, and role metadata.
 * @returns Client confirmation flow that promotes or demotes one user.
 */
export function AdminUserRoleForm({
  adminCount,
  className,
  currentRole,
  currentUserId,
  currentUserRole,
  helperDisplay = 'inline',
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  triggerMode = 'button',
  userEmail,
  userId,
}: AdminUserRoleFormProps) {
  const [requestedOpen, setRequestedOpen] = useState(() =>
    shouldOpenSensitiveActionDialog(sensitiveAuthReady, shouldAutoOpen),
  );
  const [state, formAction, pending] = useActionState(
    updateAdminUserRoleAction,
    INITIAL_UPDATE_ADMIN_USER_ROLE_STATE,
  );
  const roleAction = getAdminRoleAction({
    adminCount,
    currentRole,
    currentUserId,
    currentUserRole,
    pending,
    userId,
  });
  const confirmationLabel = getConfirmationLabel(userEmail, userId);
  const confirmationState = useSensitiveConfirmationText(
    ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT,
  );
  const reauthReturnValue = getRoleReauthReturnValue({
    sensitiveActionReturnValue,
    userId,
  });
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
    <div className={cn(triggerMode === 'menu-item' && 'w-full', className)}>
      <div
        className={cn(
          'flex flex-col items-start gap-2',
          triggerMode === 'menu-item' && 'w-full',
        )}
      >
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
              Confirmez votre identité avant de modifier les droits de{' '}
              <span className="font-medium text-zinc-200">
                {confirmationLabel}
              </span>
              .
            </>
          }
          trigger={
            <RoleActionTrigger
              describedBy={
                roleAction.disabledMessage ? `role-help-${userId}` : undefined
              }
              helperDisplay={helperDisplay}
              roleAction={roleAction}
              triggerMode={triggerMode}
              onOpen={() => setRequestedOpen(true)}
            />
          }
        >
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-white">
              {roleAction.confirmationTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
              Confirmez le compte ciblé avant de modifier ses droits
              d&apos;accès. Cette action change immédiatement les permissions de{' '}
              <span className="font-medium text-zinc-200">
                {confirmationLabel}
              </span>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>

          <form action={formAction} className="mt-5 space-y-5">
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="role" value={roleAction.targetRole} />

            <SensitiveConfirmationField
              confirmationState={confirmationState}
              inputId={`role-confirmation-${userId}`}
              label={`Saisissez ${ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}`}
              text={ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}
            />

            <RoleStatusAlert state={state} />

            <AlertDialogFooter>
              <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
              <SensitiveConfirmationSubmitButton
                variant={roleAction.variant}
                className="w-full sm:w-auto"
                confirmationState={confirmationState}
                pending={pending}
                iconStart={roleAction.confirmationIcon}
              >
                {pending ? 'Mise à jour...' : roleAction.confirmationLabel}
              </SensitiveConfirmationSubmitButton>
            </AlertDialogFooter>
          </form>
        </SensitiveActionDialog>

        <RoleDisabledMessage
          display={helperDisplay}
          id={`role-help-${userId}`}
          message={roleAction.disabledMessage}
        />

        <p className="sr-only">
          Modifier le rôle de {getAccessibleUserLabel(userEmail)} vers{' '}
          {USER_ROLE_LABELS[roleAction.targetRole]}.
        </p>
      </div>

      <ClosedRoleStatusAlert requestedOpen={requestedOpen} state={state} />
    </div>
  );
}

type RoleAction = ReturnType<typeof getAdminRoleAction>;

function getConfirmationLabel(userEmail: string | null, userId: string) {
  return userEmail ?? userId;
}

function getAccessibleUserLabel(userEmail: string | null) {
  return userEmail ?? 'cet utilisateur';
}

function RoleStatusAlert({ state }: { state: UpdateAdminUserRoleState }) {
  if (state.status !== 'error' || !state.message) {
    return null;
  }

  return (
    <StatusAlert
      className="rounded-xl !px-3 !py-3"
      variant="error"
      description={state.message}
    />
  );
}

function ClosedRoleStatusAlert({
  requestedOpen,
  state,
}: {
  requestedOpen: boolean;
  state: UpdateAdminUserRoleState;
}) {
  if (requestedOpen || state.status !== 'error' || !state.message) {
    return null;
  }

  return (
    <StatusAlert
      className="mt-2 max-w-60 rounded-xl !px-3 !py-3"
      variant="error"
      description={state.message}
    />
  );
}

function shouldOpenSensitiveActionDialog(
  sensitiveAuthReady: boolean,
  shouldAutoOpen: boolean,
) {
  return sensitiveAuthReady && shouldAutoOpen;
}

function getRoleReauthReturnValue({
  sensitiveActionReturnValue,
  userId,
}: {
  sensitiveActionReturnValue: string | undefined;
  userId: string;
}) {
  return sensitiveActionReturnValue ?? getAdminUserRoleSensitiveAction(userId);
}

function RoleDisabledMessage({
  display,
  id,
  message,
}: {
  display: 'inline' | 'tooltip';
  id: string;
  message: string | null;
}) {
  if (!message) {
    return null;
  }

  if (display === 'inline') {
    return (
      <p id={id} className="max-w-44 text-xs leading-5 text-muted-foreground">
        {message}
      </p>
    );
  }

  return (
    <span id={id} className="sr-only">
      {message}
    </span>
  );
}

function RoleActionTrigger({
  describedBy,
  helperDisplay,
  roleAction,
  triggerMode,
  onOpen,
}: {
  describedBy: string | undefined;
  helperDisplay: 'inline' | 'tooltip';
  roleAction: RoleAction;
  triggerMode: 'button' | 'menu-item';
  onOpen: () => void;
}) {
  if (triggerMode === 'menu-item') {
    return (
      <RowActionsMenuItem
        className="w-full"
        disabled={roleAction.disabled}
        variant={
          roleAction.variant === 'destructive' ? 'destructive' : 'default'
        }
        onClick={onOpen}
        icon={roleAction.icon}
      >
        {roleAction.label}
      </RowActionsMenuItem>
    );
  }

  const button = (
    <ActionButton
      type="button"
      size="compact"
      variant={roleAction.variant}
      disabled={roleAction.disabled}
      aria-describedby={describedBy}
      onClick={onOpen}
      iconStart={roleAction.icon}
    >
      {roleAction.label}
    </ActionButton>
  );

  if (!roleAction.disabledMessage || helperDisplay !== 'tooltip') {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex">{button}</span>} />
      <TooltipContent side="left" className="max-w-56 text-center">
        {roleAction.disabledMessage}
      </TooltipContent>
    </Tooltip>
  );
}

function RoleActionIcon({ isPromotion }: { isPromotion: boolean }) {
  return isPromotion ? (
    <ShieldCheck aria-hidden="true" className="h-4 w-4" />
  ) : (
    <ShieldMinus aria-hidden="true" className="h-4 w-4" />
  );
}

function getAdminRoleAction({
  adminCount,
  currentRole,
  currentUserId,
  currentUserRole,
  pending,
  userId,
}: {
  adminCount: number;
  currentRole: UserRole;
  currentUserId: string;
  currentUserRole: UserRole;
  pending: boolean;
  userId: string;
}) {
  const currentRoleIsPrivileged = isPrivilegedRole(currentRole);
  const targetRole = currentRoleIsPrivileged
    ? USER_ROLES.user
    : USER_ROLES.admin;
  const isPromotion = targetRole === USER_ROLES.admin;
  const isSelfDemotion = userId === currentUserId && currentRoleIsPrivileged;
  const isLastAdminDemotion = currentRoleIsPrivileged && adminCount <= 1;
  const isOwnerDemotion = currentRole === USER_ROLES.owner;
  const isCurrentUserOwner = currentUserRole === USER_ROLES.owner;
  const disabledMessage = getDisabledRoleActionMessage({
    isCurrentUserOwner,
    isLastAdminDemotion,
    isOwnerDemotion,
    isSelfDemotion,
  });
  const icon = <RoleActionIcon isPromotion={isPromotion} />;

  return {
    confirmationIcon: icon,
    confirmationLabel: isPromotion
      ? 'Confirmer le rôle admin'
      : 'Confirmer la rétrogradation',
    confirmationTitle: isPromotion
      ? 'Rendre cet utilisateur administrateur ?'
      : 'Rétrograder cet administrateur ?',
    disabled: pending || Boolean(disabledMessage),
    disabledMessage,
    icon,
    label: pending
      ? 'Mise à jour...'
      : isPromotion
        ? 'Rendre admin'
        : 'Rétrograder',
    targetRole,
    variant: isPromotion ? ('surface' as const) : ('destructive' as const),
  };
}

function isPrivilegedRole(role: UserRole) {
  return role === USER_ROLES.admin || role === USER_ROLES.owner;
}

function getDisabledRoleActionMessage({
  isCurrentUserOwner,
  isLastAdminDemotion,
  isOwnerDemotion,
  isSelfDemotion,
}: {
  isCurrentUserOwner: boolean;
  isLastAdminDemotion: boolean;
  isOwnerDemotion: boolean;
  isSelfDemotion: boolean;
}) {
  if (!isCurrentUserOwner) {
    return 'Seul le propriétaire peut modifier les rôles administrateurs.';
  }

  if (isSelfDemotion) {
    return 'Votre propre rôle ne peut pas être modifié ici.';
  }

  if (isOwnerDemotion) {
    return 'Le propriétaire ne peut pas être rétrogradé ici.';
  }

  if (isLastAdminDemotion) {
    return 'Il doit rester au moins un administrateur.';
  }

  return null;
}
