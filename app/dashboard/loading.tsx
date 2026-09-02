import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

import { DashboardCockpitLoading } from './_components/dashboard-cockpit-loading';

export { DashboardCockpitLoading } from './_components/dashboard-cockpit-loading';
const ANALYSIS_KEYS = [
  'performance',
  'allocation',
  'gains',
  'flows',
  'tax',
] as const;

/** Loading state aligned with the dashboard cockpit and its active analysis. */
export default function DashboardLoading() {
  return (
    <AppLoadingShell pageClassName="dashboard-cockpit gap-5 lg:gap-6">
      <header className="space-y-3 pb-1">
        <Skeleton className="h-8 w-52 rounded-lg" />
        <Skeleton className="h-4 w-48 rounded-md" />
      </header>
      <DashboardCockpitLoading />
      <section
        className="space-y-4"
        data-slot="dashboard-loading-analysis-navigation"
      >
        <div
          className="sm:hidden"
          data-slot="dashboard-loading-mobile-analysis"
        >
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
        <div
          className="hidden grid-cols-5 gap-1 rounded-xl bg-card p-1 sm:grid"
          data-slot="dashboard-loading-desktop-analyses"
        >
          {ANALYSIS_KEYS.map((key) => (
            <Skeleton key={key} className="h-10 rounded-lg" />
          ))}
        </div>
        <DashboardAnalysisSkeleton />
      </section>
    </AppLoadingShell>
  );
}

function DashboardAnalysisSkeleton() {
  return (
    <Card
      className="space-y-5 px-5 py-5 sm:px-6"
      data-slot="dashboard-loading-analysis-panel"
    >
      <Skeleton className="h-6 w-52 rounded-md" />
      <Skeleton className="h-4 w-80 max-w-full rounded-md" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </Card>
  );
}
