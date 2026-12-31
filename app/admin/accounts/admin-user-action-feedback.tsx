/** @fileoverview Shared feedback for role and account status changes. */
import { StatusAlert } from '@/components/ui/status-alert';
import { cn } from '@/lib/utils';
import type { UpdateAdminUserRoleState } from './actions';

/** Displays an action error in the dialog or beside its trigger when closed. */
export function AdminUserActionError({
  state,
  outsideDialog = false,
}: {
  state: UpdateAdminUserRoleState;
  outsideDialog?: boolean;
}) {
  if (state.status !== 'error' || !state.message) return null;
  return (
    <StatusAlert
      className={cn('rounded-xl !px-3 !py-3', outsideDialog && 'mt-2 max-w-60')}
      variant="error"
      description={state.message}
    />
  );
}

/** Keeps the disabled reason accessible when visual help uses a tooltip. */
export function AdminUserDisabledMessage({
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
