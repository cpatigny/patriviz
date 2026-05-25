'use client';

import { useActionState } from 'react';
import { Ban, RotateCcw } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import {
  SensitiveConfirmationField,
  SensitiveConfirmationSubmitButton,
} from '@/components/security/sensitive-confirmation';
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
  USER_STATUSES,
} from '@/lib/constants/auth';
import { getAdminUserStatusSensitiveAction } from '@/lib/constants/sensitive-actions';
import type { UserRole, UserStatus } from '@/lib/types/auth';
import { cn } from '@/lib/utils';

import { useAdminSensitiveActionDialogState } from './admin-sensitive-action-dialog-state';
import {
  requestAdminUserManagementReauthAction,
  updateAdminUserStatusAction,
  type UpdateAdminUserStatusState,
} from './actions';

const INITIAL_UPDATE_ADMIN_USER_STATUS_STATE: UpdateAdminUserStatusState = {
  message: null,
  status: 'idle',
};

type AdminUserStatusFormProps = {
  className?: string | undefined;
  currentRole: UserRole;
  currentStatus: UserStatus;
  currentUserId: string;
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
 * Renders the ban/reactivate action for one admin user row.
 *
 * @param props Current row identity, current admin id, and access status.
 * @returns Client confirmation flow that bans or reactivates one user.
 */
export function AdminUserStatusForm({
  className,
  currentRole,
  currentStatus,
  currentUserId,
  helperDisplay = 'inline',
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  triggerMode = 'button',
  userEmail,
  userId,
}: AdminUserStatusFormProps) {
  const [state, formAction, pending] = useActionState(
    updateAdminUserStatusAction,
    INITIAL_UPDATE_ADMIN_USER_STATUS_STATE,
  );
  const statusAction = getAdminStatusAction({
    currentRole,
    currentStatus,
    currentUserId,
    pending,
    userId,
  });
  const confirmationLabel = userEmail ?? userId;
  const {
    confirmationState,
    handleOpenChange,
    handleVerificationExpired,
    requestedOpen,
    setRequestedOpen,
  } = useAdminSensitiveActionDialogState({
    confirmationText: ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT,
    sensitiveAuthReady,
    shouldAutoOpen,
    state,
  });
  const reauthReturnValue = getStatusReauthReturnValue({
    sensitiveActionReturnValue,
    userId,
  });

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
              Confirmez votre identité avant de modifier l’accès de{' '}
              <span className="font-medium text-zinc-200">
                {confirmationLabel}
              </span>
              .
            </>
          }
          trigger={
            <StatusActionTrigger
              describedBy={
                statusAction.disabledMessage
                  ? `status-help-${userId}`
                  : undefined
              }
              helperDisplay={helperDisplay}
              statusAction={statusAction}
              triggerMode={triggerMode}
              onOpen={() => setRequestedOpen(true)}
            />
          }
        >
          <AdminUserStatusConfirmationHeader
            confirmationDescription={statusAction.confirmationDescription}
            confirmationLabel={confirmationLabel}
            title={statusAction.confirmationTitle}
          />

          <AdminUserStatusConfirmationForm
            confirmationState={confirmationState}
            formAction={formAction}
            pending={pending}
            state={state}
            statusAction={statusAction}
            userId={userId}
          />
        </SensitiveActionDialog>

        <StatusDisabledMessage
          display={helperDisplay}
          id={`status-help-${userId}`}
          message={statusAction.disabledMessage}
        />
      </div>

      <ClosedStatusFormAlert requestedOpen={requestedOpen} state={state} />
    </div>
  );
}

type StatusAction = ReturnType<typeof getAdminStatusAction>;

type StatusConfirmationState = Parameters<
  typeof SensitiveConfirmationField
>[0]['confirmationState'];

function AdminUserStatusConfirmationHeader({
  confirmationDescription,
  confirmationLabel,
  title,
}: {
  confirmationDescription: string;
  confirmationLabel: string;
  title: string;
}) {
  return (
    <AlertDialogHeader>
      <AlertDialogTitle className="text-lg font-semibold text-white">
        {title}
      </AlertDialogTitle>
      <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
        {confirmationDescription}{' '}
        <span className="font-medium text-zinc-200">{confirmationLabel}</span>.
      </AlertDialogDescription>
    </AlertDialogHeader>
  );
}

function AdminUserStatusConfirmationForm({
  confirmationState,
  formAction,
  pending,
  state,
  statusAction,
  userId,
}: {
  confirmationState: StatusConfirmationState;
  formAction: (payload: FormData) => void;
  pending: boolean;
  state: UpdateAdminUserStatusState;
  statusAction: StatusAction;
  userId: string;
}) {
  return (
    <form action={formAction} className="mt-5 space-y-5">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="status" value={statusAction.targetStatus} />

      <SensitiveConfirmationField
        confirmationState={confirmationState}
        inputId={`status-confirmation-${userId}`}
        label={`Saisissez ${ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}`}
        text={ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}
      />

      <StatusFormAlert state={state} />

      <AlertDialogFooter>
        <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
        <SensitiveConfirmationSubmitButton
          variant={statusAction.variant}
          className="w-full sm:w-auto"
          confirmationState={confirmationState}
          pending={pending}
          iconStart={statusAction.confirmationIcon}
        >
          {pending ? 'Mise à jour...' : statusAction.confirmationLabel}
        </SensitiveConfirmationSubmitButton>
      </AlertDialogFooter>
    </form>
  );
}

function StatusFormAlert({ state }: { state: UpdateAdminUserStatusState }) {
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

function ClosedStatusFormAlert({
  requestedOpen,
  state,
}: {
  requestedOpen: boolean;
  state: UpdateAdminUserStatusState;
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

function getStatusReauthReturnValue({
  sensitiveActionReturnValue,
  userId,
}: {
  sensitiveActionReturnValue: string | undefined;
  userId: string;
}) {
  return (
    sensitiveActionReturnValue ?? getAdminUserStatusSensitiveAction(userId)
  );
}

function StatusDisabledMessage({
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

function StatusActionTrigger({
  describedBy,
  helperDisplay,
  statusAction,
  triggerMode,
  onOpen,
}: {
  describedBy: string | undefined;
  helperDisplay: 'inline' | 'tooltip';
  statusAction: StatusAction;
  triggerMode: 'button' | 'menu-item';
  onOpen: () => void;
}) {
  if (triggerMode === 'menu-item') {
    return (
      <RowActionsMenuItem
        className="w-full"
        disabled={statusAction.disabled}
        variant={
          statusAction.variant === 'destructive' ? 'destructive' : 'default'
        }
        onClick={onOpen}
        icon={statusAction.icon}
      >
        {statusAction.label}
      </RowActionsMenuItem>
    );
  }

  const button = (
    <ActionButton
      type="button"
      size="compact"
      variant={statusAction.variant}
      disabled={statusAction.disabled}
      aria-describedby={describedBy}
      onClick={onOpen}
      iconStart={statusAction.icon}
    >
      {statusAction.label}
    </ActionButton>
  );

  if (!statusAction.disabledMessage || helperDisplay !== 'tooltip') {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex">{button}</span>} />
      <TooltipContent side="left" className="max-w-56 text-center">
        {statusAction.disabledMessage}
      </TooltipContent>
    </Tooltip>
  );
}

function getAdminStatusAction({
  currentRole,
  currentStatus,
  currentUserId,
  pending,
  userId,
}: {
  currentRole: UserRole;
  currentStatus: UserStatus;
  currentUserId: string;
  pending: boolean;
  userId: string;
}) {
  const isBanned = currentStatus === USER_STATUSES.banned;
  const targetStatus = isBanned ? USER_STATUSES.active : USER_STATUSES.banned;
  const disabledMessage = getDisabledStatusActionMessage({
    currentRole,
    isBan: targetStatus === USER_STATUSES.banned,
    isSelf: userId === currentUserId,
  });
  const icon = isBanned ? (
    <RotateCcw aria-hidden="true" className="h-4 w-4" />
  ) : (
    <Ban aria-hidden="true" className="h-4 w-4" />
  );

  return {
    confirmationDescription: isBanned
      ? 'Ce compte pourra de nouveau se connecter à Patriviz'
      : 'Les sessions ouvertes seront fermées et la connexion sera bloquée pour',
    confirmationIcon: icon,
    confirmationLabel: isBanned ? 'Réactiver le compte' : 'Bannir le compte',
    confirmationTitle: isBanned
      ? 'Réactiver cet utilisateur ?'
      : 'Bannir cet utilisateur ?',
    disabled: pending || Boolean(disabledMessage),
    disabledMessage,
    icon,
    label: pending ? 'Mise à jour...' : isBanned ? 'Réactiver' : 'Bannir',
    targetStatus,
    variant: isBanned ? ('surface' as const) : ('destructive' as const),
  };
}

function getDisabledStatusActionMessage({
  currentRole,
  isBan,
  isSelf,
}: {
  currentRole: UserRole;
  isBan: boolean;
  isSelf: boolean;
}) {
  if (!isBan) {
    return null;
  }

  if (isSelf) {
    return 'Vous ne pouvez pas bannir votre propre compte.';
  }

  if (currentRole === USER_ROLES.admin || currentRole === USER_ROLES.owner) {
    return 'Rétrogradez ce compte avant de le bannir.';
  }

  return null;
}
