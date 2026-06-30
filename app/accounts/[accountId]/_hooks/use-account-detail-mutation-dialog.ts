'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

type AccountDetailMutationDialogOptions = {
  onOpenChange?: ((open: boolean) => void) | undefined;
  open?: boolean | undefined;
};

type CloseAndRefreshOptions = {
  beforeRefresh?: (() => void) | undefined;
};

/**
 * Manages controlled or uncontrolled account-detail mutation dialogs and the
 * standard close-preserve-refresh success lifecycle.
 *
 * @param options Optional controlled open state from a parent row action.
 * @returns Dialog open state, open setter, and success finalizer. The
 * finalizer closes first, then runs optional follow-up work and refreshes the
 * route in a transition.
 */
export function useAccountDetailMutationDialog({
  onOpenChange,
  open,
}: AccountDetailMutationDialogOptions = {}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = open !== undefined && onOpenChange !== undefined;
  const dialogOpen = controlled ? open : internalOpen;
  const setDialogOpen = controlled ? onOpenChange : setInternalOpen;

  function closeAndRefresh(
    afterClose?: () => void,
    options: CloseAndRefreshOptions = {},
  ) {
    setDialogOpen(false);
    startTransition(() => {
      afterClose?.();
      options.beforeRefresh?.();
      router.refresh();
    });
  }

  return {
    dialogOpen,
    setDialogOpen,
    closeAndRefresh,
  };
}
