import { LoaderCircle } from 'lucide-react';

import { cn } from '@/lib/utils';

type LoadingSpinnerProps = {
  className?: string | undefined;
};

/**
 * Shared subtle spinner used in pending UI states across forms and actions.
 */
export function LoadingSpinner({ className }: LoadingSpinnerProps) {
  return (
    <LoaderCircle
      data-testid="loading-spinner"
      aria-hidden="true"
      className={cn('size-4 animate-spin text-current', className)}
    />
  );
}
