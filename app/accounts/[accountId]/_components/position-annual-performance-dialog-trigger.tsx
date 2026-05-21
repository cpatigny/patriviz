'use client';

/**
 * @fileoverview Lightweight trigger that loads the expensive position analysis
 * dialog only after the user asks for it.
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';

import { ChartNoAxesCombined } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import type { PositionAnnualPerformanceDialogProps } from './position-annual-performance-dialog';

type PositionAnalysisTriggerVariant = 'icon' | 'text';
type PositionAnnualPerformanceDialogTriggerProps =
  PositionAnnualPerformanceDialogProps & {
    triggerVariant?: PositionAnalysisTriggerVariant;
  };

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
 * Renders a chart trigger and imports the full analysis dialog on demand.
 *
 * @param props Position identity, account scope, and trigger display variant.
 * @returns Lightweight trigger before first use, then the real dialog.
 */
export function PositionAnnualPerformanceDialogTrigger({
  triggerVariant = 'icon',
  ...props
}: PositionAnnualPerformanceDialogTriggerProps) {
  const [activated, setActivated] = useState(false);

  if (activated) {
    return (
      <DeferredPositionAnnualPerformanceDialog
        {...props}
        initialOpen={true}
        triggerVariant={triggerVariant}
      />
    );
  }

  return (
    <PositionAnalysisTrigger
      label={`Analyse de ${props.positionLabel}`}
      onClick={() => setActivated(true)}
      variant={triggerVariant}
    />
  );
}

function PositionAnalysisTrigger({
  label = "Chargement de l'analyse",
  loading = false,
  onClick,
  variant = 'icon',
}: {
  label?: string;
  loading?: boolean;
  onClick?: () => void;
  variant?: PositionAnalysisTriggerVariant;
}) {
  if (variant === 'text') {
    return (
      <Button
        type="button"
        aria-label={label}
        aria-busy={loading || undefined}
        disabled={loading}
        onClick={onClick}
        size="sm"
        variant="surfaceGhost"
        className="border border-app-accent/30 bg-app-accent-muted/35 text-app-accent-soft hover:border-app-accent/55 hover:bg-app-accent-muted/65 hover:text-white"
      >
        <ChartNoAxesCombined aria-hidden="true" data-icon="inline-start" />
        Voir l&apos;analyse
      </Button>
    );
  }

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
            <ChartNoAxesCombined aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
