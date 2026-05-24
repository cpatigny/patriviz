'use client';

/**
 * @fileoverview Shared client state for admin sensitive-action dialogs.
 */

import { useCallback, useState } from 'react';

import {
  useSensitiveConfirmationText,
  type SensitiveConfirmationState,
} from '@/components/security/sensitive-confirmation';
import { clearSensitiveActionReturnFromUrl } from '@/components/security/sensitive-action-return';
import {
  useActionStateFeedback,
  type ActionFeedbackState,
} from '@/lib/hooks/use-action-state-feedback';

type AdminSensitiveActionDialogStateInput<TState extends ActionFeedbackState> =
  {
    closeOnSuccess?: boolean | undefined;
    confirmationText: string;
    sensitiveAuthReady: boolean;
    shouldAutoOpen: boolean;
    state: TState;
  };

type AdminSensitiveActionDialogState = {
  confirmationState: SensitiveConfirmationState;
  handleOpenChange: (open: boolean) => void;
  handleVerificationExpired: () => void;
  requestedOpen: boolean;
  setRequestedOpen: (open: boolean) => void;
};

/**
 * Coordinates open state, confirmation reset, and return-url cleanup for admin
 * sensitive-action dialogs.
 *
 * @param input Current action state, confirmation text, and initial open flags.
 * @returns Dialog state and handlers shared by admin sensitive-action forms.
 */
export function useAdminSensitiveActionDialogState<
  TState extends ActionFeedbackState,
>({
  closeOnSuccess = true,
  confirmationText,
  sensitiveAuthReady,
  shouldAutoOpen,
  state,
}: AdminSensitiveActionDialogStateInput<TState>): AdminSensitiveActionDialogState {
  const [requestedOpen, setRequestedOpen] = useState(
    () => sensitiveAuthReady && shouldAutoOpen,
  );
  const confirmationState = useSensitiveConfirmationText(confirmationText);

  const resetDialogState = useCallback(() => {
    confirmationState.resetConfirmation();
    clearSensitiveActionReturnFromUrl();
  }, [confirmationState]);

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (closeOnSuccess) {
        setRequestedOpen(false);
        resetDialogState();
      }
    },
  });

  const handleOpenChange = useCallback(
    (open: boolean) => {
      setRequestedOpen(open);

      if (!open) {
        resetDialogState();
      }
    },
    [resetDialogState],
  );

  return {
    confirmationState,
    handleOpenChange,
    handleVerificationExpired: resetDialogState,
    requestedOpen,
    setRequestedOpen,
  };
}
