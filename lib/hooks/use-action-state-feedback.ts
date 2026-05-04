'use client';

/**
 * @fileoverview Shared client-side feedback handling for useActionState
 * mutation results.
 */

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

export type ActionFeedbackState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

type UseActionStateFeedbackOptions = {
  onError?: ((message: string) => void) | undefined;
  onSuccess?: ((message: string) => void) | undefined;
  showErrorToast?: boolean | undefined;
  showSuccessToast?: boolean | undefined;
};

/**
 * Shows consistent toast feedback for action-state mutations and deduplicates
 * the same action state during client re-renders.
 *
 * @param state Current action state returned by useActionState.
 * @param options Optional callbacks and toast display controls for success and
 * error states.
 * @returns Nothing. Feedback is synchronized through React effects.
 */
export function useActionStateFeedback(
  state: ActionFeedbackState,
  options: UseActionStateFeedbackOptions = {},
) {
  const lastHandledStateRef = useRef<ActionFeedbackState | null>(null);
  const { onError, onSuccess, showErrorToast, showSuccessToast } = options;

  useEffect(() => {
    if (!state.message) {
      lastHandledStateRef.current = null;
      return;
    }

    if (lastHandledStateRef.current === state) {
      return;
    }

    if (state.status === 'success') {
      lastHandledStateRef.current = state;

      if (showSuccessToast !== false) {
        toast.success(state.message);
      }

      onSuccess?.(state.message);
      return;
    }

    if (state.status === 'error') {
      lastHandledStateRef.current = state;

      if (showErrorToast) {
        toast.error(state.message);
      }

      onError?.(state.message);
    }
  }, [
    onError,
    onSuccess,
    showErrorToast,
    showSuccessToast,
    state,
    state.message,
    state.status,
  ]);
}
