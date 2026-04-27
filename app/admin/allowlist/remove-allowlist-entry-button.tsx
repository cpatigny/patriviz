'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { ActionButton } from '@/components/ui/action';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

import {
  removeAllowlistEntryAction,
  type RemoveAllowlistEntryState,
} from './actions';

const INITIAL_REMOVE_ALLOWLIST_ENTRY_STATE: RemoveAllowlistEntryState = {
  message: null,
  status: 'idle',
};

type RemoveAllowlistEntryButtonProps = {
  entryId: string;
};

/**
 * Client-side remove button for a single allowlist row.
 */
export function RemoveAllowlistEntryButton({
  entryId,
}: RemoveAllowlistEntryButtonProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    removeAllowlistEntryAction,
    INITIAL_REMOVE_ALLOWLIST_ENTRY_STATE,
  );

  useEffect(() => {
    if (!state.message) {
      return;
    }

    if (state.status === 'success') {
      toast.success(state.message);
      router.refresh();
      return;
    }

    if (state.status === 'error') {
      toast.error(state.message);
    }
  }, [router, state.message, state.status]);

  return (
    <form action={formAction}>
      <input type="hidden" name="entryId" value={entryId} />
      <ActionButton
        type="submit"
        variant="destructive"
        size="compact"
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner className="text-red-200" />
          ) : (
            <Trash2 aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        {pending ? 'Suppression...' : 'Supprimer'}
      </ActionButton>
    </form>
  );
}
