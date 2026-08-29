'use client';

import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import type { MouseEvent } from 'react';

import { APP_ROUTES } from '@/lib/constants/routes';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

import type { DashboardAnalysis } from './dashboard-analysis';

const ANALYSIS_LINKS = [
  ['performance', 'Performance'],
  ['allocation', 'Allocation'],
  ['plus-values', 'Plus-values'],
  ['flux', 'Flux et revenus'],
  ['fiscalite', 'Fiscalité'],
] as const;

function isPrimaryUnmodifiedClick(event: MouseEvent<HTMLAnchorElement>) {
  return (
    event.button === 0 &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    event.currentTarget.target !== '_blank'
  );
}

/**
 * Provides compact in-page navigation across the dashboard analysis areas.
 *
 * @returns Accessible analysis links with a persistent active state.
 */
export function DashboardAnalysisNavigation({
  activeAnalysis,
  basePath = APP_ROUTES.dashboard,
  onAnalysisSelect,
}: {
  activeAnalysis: DashboardAnalysis;
  basePath?: string | undefined;
  onAnalysisSelect?: ((analysis: DashboardAnalysis) => void) | undefined;
}) {
  const activeLabel = ANALYSIS_LINKS.find(
    ([analysis]) => analysis === activeAnalysis,
  )?.[1];

  return (
    <nav
      aria-label="Analyses du patrimoine"
      id="analyses"
      className="scroll-mt-24"
    >
      <div className="sm:hidden">
        <Popover>
          <PopoverTrigger className="flex min-h-11 w-full items-center justify-between rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
            <span>Analyse : {activeLabel}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-[min(20rem,calc(100vw-2rem))] p-1.5"
          >
            <div className="grid gap-1">
              {ANALYSIS_LINKS.map(([analysis, label]) => (
                <Link
                  aria-current={
                    activeAnalysis === analysis ? 'page' : undefined
                  }
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-app-fill-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 aria-[current=page]:bg-app-accent-muted aria-[current=page]:text-accent"
                  href={`${basePath}?analysis=${analysis}#analyses`}
                  key={analysis}
                  onClick={(event) => {
                    if (isPrimaryUnmodifiedClick(event)) {
                      onAnalysisSelect?.(analysis);
                    }
                  }}
                >
                  {label}
                </Link>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      <div className="hidden gap-1 rounded-xl border border-border bg-card p-1 sm:flex">
        {ANALYSIS_LINKS.map(([analysis, label]) => {
          const href = `${basePath}?analysis=${analysis}#analyses`;

          return (
            <Link
              key={analysis}
              aria-current={activeAnalysis === analysis ? 'page' : undefined}
              href={href}
              onClick={(event) => {
                if (!onAnalysisSelect || !isPrimaryUnmodifiedClick(event)) {
                  return;
                }

                onAnalysisSelect(analysis);
              }}
              scroll
              className="inline-flex min-h-11 min-w-max flex-1 items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-app-fill-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 aria-[current=page]:bg-app-accent-muted aria-[current=page]:text-accent"
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
