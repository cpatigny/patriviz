'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { ActionButton } from '@/components/ui/action';

/** Refreshes the displayed read model without restarting billing operations. */
export function WithdrawalRefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <ActionButton
      type="button"
      variant="ghost"
      size="compact"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
      iconStart={<RefreshCw className="size-4" aria-hidden="true" />}
    >
      {pending ? 'Actualisation…' : 'Actualiser le suivi'}
    </ActionButton>
  );
}
