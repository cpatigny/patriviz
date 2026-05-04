import type { ComponentProps } from 'react';

import { LoaderCircle } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * Shared subtle spinner used in pending UI states across forms and actions.
 */
export function LoadingSpinner({ className, ...props }: ComponentProps<'svg'>) {
  return (
    <LoaderCircle
      data-testid="loading-spinner"
      role="status"
      aria-label="Loading"
      className={cn('size-4 animate-spin text-current', className)}
      {...props}
    />
  );
}
