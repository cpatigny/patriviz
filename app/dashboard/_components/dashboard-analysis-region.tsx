'use client';

import { useState, type ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { APP_ROUTES } from '@/lib/constants/routes';

import { DashboardAnalysisNavigation } from './dashboard-analysis-navigation';
import type { DashboardAnalysis } from './dashboard-analysis';

const ANALYSIS_LABELS: Record<DashboardAnalysis, string> = {
  allocation: 'Allocation',
  fiscalite: 'Fiscalité',
  flux: 'Flux et revenus',
  performance: 'Performance',
  'plus-values': 'Plus-values',
};

/** Keeps tab feedback immediate while the server renders the selected view. */
export function DashboardAnalysisRegion({
  activeAnalysis,
  basePath = APP_ROUTES.dashboard,
  children,
}: {
  activeAnalysis: DashboardAnalysis;
  basePath?: string | undefined;
  children: ReactNode;
}) {
  const [navigationState, setNavigationState] = useState<{
    confirmedAnalysis: DashboardAnalysis;
    pendingAnalysis: DashboardAnalysis | null;
  }>({ confirmedAnalysis: activeAnalysis, pendingAnalysis: null });

  if (navigationState.confirmedAnalysis !== activeAnalysis) {
    setNavigationState({
      confirmedAnalysis: activeAnalysis,
      pendingAnalysis: null,
    });
  }

  const pendingAnalysis =
    navigationState.confirmedAnalysis === activeAnalysis
      ? navigationState.pendingAnalysis
      : null;

  const isPending =
    pendingAnalysis !== null && pendingAnalysis !== activeAnalysis;
  const displayedAnalysis = isPending ? pendingAnalysis : activeAnalysis;

  return (
    <div className="space-y-5">
      <DashboardAnalysisNavigation
        activeAnalysis={displayedAnalysis}
        basePath={basePath}
        onAnalysisSelect={(analysis) => {
          if (analysis === activeAnalysis) {
            return;
          }

          setNavigationState({
            confirmedAnalysis: activeAnalysis,
            pendingAnalysis: analysis,
          });
        }}
      />
      {isPending ? (
        <DashboardAnalysisSkeleton analysis={displayedAnalysis} />
      ) : (
        children
      )}
    </div>
  );
}

function DashboardAnalysisSkeleton({
  analysis,
}: {
  analysis: DashboardAnalysis;
}) {
  const label = ANALYSIS_LABELS[analysis];

  return (
    <section
      aria-busy="true"
      aria-label={`Chargement de l’analyse ${label}`}
      className="space-y-4"
      role="status"
    >
      <div className="space-y-2 px-1">
        <Skeleton className="h-6 w-52 rounded-lg" />
        <Skeleton className="h-4 w-full max-w-xl rounded-md" />
      </div>
      <Card className="min-w-0 px-5 py-5 sm:px-6 sm:py-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
          <div className="space-y-4">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-9 w-48 rounded-lg" />
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-4/5 rounded-md" />
          </div>
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </Card>
    </section>
  );
}
