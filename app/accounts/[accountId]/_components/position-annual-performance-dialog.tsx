'use client';

/**
 * @fileoverview Dialog showing annual performance for one position/support.
 */

import { BarChart3 } from 'lucide-react';

import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { PortfolioAnnualPerformanceSummary } from '@/lib/portfolio/portfolio-annual-performance';
import { cn } from '@/lib/utils';

type PositionAnnualPerformanceDialogProps = {
  currency: string;
  positionLabel: string;
  rows: readonly PortfolioAnnualPerformanceSummary[];
};

/**
 * Renders the graph icon trigger and annual performance dialog for a position.
 *
 * @param props Position label, currency, and precomputed annual rows.
 * @returns An accessible icon trigger plus dialog content.
 */
export function PositionAnnualPerformanceDialog({
  currency,
  positionLabel,
  rows,
}: PositionAnnualPerformanceDialogProps) {
  const triggerLabel = `Voir la performance annuelle de ${positionLabel}`;

  return (
    <Dialog>
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-md border border-app-accent/40 bg-app-accent-muted/45 text-app-accent-soft shadow-[0_0_0_1px_rgba(255,255,255,0.04)] transition-colors hover:border-app-accent/70 hover:bg-app-accent-muted/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40',
              )}
              aria-label={triggerLabel}
            >
              <BarChart3 aria-hidden="true" className="h-3.5 w-3.5" />
            </DialogTrigger>
          }
        />
        <TooltipContent>{triggerLabel}</TooltipContent>
      </Tooltip>

      <DialogContent className="w-[min(92vw,52rem)]">
        <div className="space-y-5 pr-9">
          <header className="space-y-2">
            <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
              Performance par ligne
            </p>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                Performance annuelle
              </h2>
              <p className="text-sm leading-6 text-muted-foreground">
                {positionLabel}
              </p>
            </div>
          </header>

          <AnnualPerformanceSection
            cardLabel="Support / position"
            currency={currency}
            description="Performance estimée en %, gain ou perte en euros, et flux nets propres à cette ligne par année civile."
            rows={rows}
            scope="position"
            title={positionLabel}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
