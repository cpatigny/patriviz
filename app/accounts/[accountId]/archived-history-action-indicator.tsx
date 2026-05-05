'use client';

import { Archive } from 'lucide-react';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

/**
 * Explains why archived-position history rows cannot be edited or deleted.
 */
export function ArchivedHistoryActionIndicator({
  label = 'Position archivée',
  layout = 'icon',
}: {
  label?: string;
  layout?: 'icon' | 'inline';
}) {
  if (layout === 'inline') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-1 text-xs font-medium text-muted-foreground">
        <Archive aria-hidden="true" className="h-3.5 w-3.5" />
        {label}
      </span>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex cursor-not-allowed items-center justify-center">
              <button
                type="button"
                disabled
                aria-label={label}
                className="inline-flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-md bg-muted/60 text-muted-foreground opacity-70"
              >
                <Archive aria-hidden="true" className="h-4 w-4" />
              </button>
            </span>
          }
        />
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
