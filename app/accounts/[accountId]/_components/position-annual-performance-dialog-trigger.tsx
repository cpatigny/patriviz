'use client';

/**
 * @fileoverview Lightweight trigger that loads the expensive position analysis
 * dialog only after the user asks for it.
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';

import { BarChart3 } from 'lucide-react';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import type { PositionAnnualPerformanceDialogProps } from './position-annual-performance-dialog';

const DeferredPositionAnnualPerformanceDialog = dynamic(
  () =>
    import('./position-annual-performance-dialog').then(
      (module) => module.PositionAnnualPerformanceDialog,
    ),
  {
    loading: () => <PositionAnalysisTrigger loading />,
  },
);

/**
 * Renders a small chart trigger and imports the full analysis dialog on demand.
 *
 * @param props Position identity and account scope for the deferred dialog.
 * @returns Lightweight trigger before first use, then the real dialog.
 */
export function PositionAnnualPerformanceDialogTrigger(
  props: PositionAnnualPerformanceDialogProps,
) {
  const [activated, setActivated] = useState(false);

  if (activated) {
    return (
      <DeferredPositionAnnualPerformanceDialog {...props} initialOpen={true} />
    );
  }

  return (
    <PositionAnalysisTrigger
      label={`Analyse de ${props.positionLabel}`}
      onClick={() => setActivated(true)}
    />
  );
}

function PositionAnalysisTrigger({
  label = 'Chargement de l’analyse',
  loading = false,
  onClick,
}: {
  label?: string;
  loading?: boolean;
  onClick?: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            aria-busy={loading || undefined}
            disabled={loading}
            onClick={onClick}
            className={cn(
              'inline-flex h-7 w-7 items-center justify-center rounded-md border border-app-accent/40 bg-app-accent-muted/45 text-app-accent-soft transition-colors hover:border-app-accent/70 hover:bg-app-accent-muted/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 disabled:cursor-wait disabled:opacity-70',
            )}
          >
            <BarChart3 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
