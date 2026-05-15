'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { preserveAccountDetailTabBeforeRefresh } from '../_components/account-detail-tab-persistence';

type AccountDetailMutationDialogOptions = {
  onOpenChange?: ((open: boolean) => void) | undefined;
  open?: boolean | undefined;
};

/**
 * Manages controlled or uncontrolled account-detail mutation dialogs and the
 * standard close-preserve-refresh success lifecycle.
 *
 * @param options Optional controlled open state from a parent row action.
 * @returns Dialog open state, open setter, and success finalizer.
 */
export function useAccountDetailMutationDialog({
  onOpenChange,
  open,
}: AccountDetailMutationDialogOptions = {}) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = open !== undefined && onOpenChange !== undefined;
  const dialogOpen = controlled ? open : internalOpen;
  const setDialogOpen = controlled ? onOpenChange : setInternalOpen;

  function closeAndRefresh() {
    setDialogOpen(false);
    preserveAccountDetailTabBeforeRefresh();
    router.refresh();
  }

  return {
    dialogOpen,
    setDialogOpen,
    closeAndRefresh,
  };
}
