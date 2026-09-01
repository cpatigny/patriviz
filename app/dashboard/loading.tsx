import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const KPI_KEYS = ['wealth', 'tax', 'cash', 'gain'] as const;
const INSIGHT_KEYS = ['contributors', 'allocation', 'quality'] as const;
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
      <section
        className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] border border-border bg-card sm:grid-cols-2 xl:grid-cols-4 [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t sm:[&>*:nth-child(2)]:border-t-0 sm:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l"
        data-slot="dashboard-loading-kpis"
      >
        {KPI_KEYS.map((key) => (
          <div key={key} className="space-y-3 px-5 py-4">
            <Skeleton className="h-3.5 w-32 rounded-md" />
            <Skeleton className="h-7 w-36 rounded-md" />
          </div>
        ))}
      </section>
      <section
        className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(19rem,0.8fr)]"
        data-slot="dashboard-loading-primary-row"
      >
        <DashboardChartSkeleton />
        <DashboardReconciliationSkeleton />
      </section>
      <section
        className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.78fr)_minmax(18rem,0.78fr)]"
        data-slot="dashboard-loading-insight-row"
      >
        {INSIGHT_KEYS.map((key, index) => (
          <DashboardInsightSkeleton key={key} kind={index} />
        ))}
      </section>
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

function DashboardChartSkeleton() {
  return (
    <Card
      className="min-w-0 px-5 py-5 sm:px-6"
      data-slot="dashboard-loading-chart"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-40 rounded-md" />
          <Skeleton className="h-8 w-36 rounded-md" />
          <Skeleton className="h-3.5 w-28 rounded-md" />
        </div>
        <Skeleton className="h-9 w-36 rounded-lg" />
      </div>
      <div className="mt-5 space-y-8 rounded-xl border border-border/70 p-5">
        <Skeleton className="h-px w-full" />
        <Skeleton className="h-px w-full" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-px w-full" />
      </div>
    </Card>
  );
}

function DashboardReconciliationSkeleton() {
  return (
    <Card className="space-y-5 px-5 py-5 sm:px-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-64 max-w-full rounded-md" />
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-4 w-4/5 rounded-md" />
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="space-y-4 border-t border-border pt-5">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex justify-between gap-4">
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-4 w-28 rounded-md" />
          </div>
        ))}
      </div>
    </Card>
  );
}

function DashboardInsightSkeleton({ kind }: { kind: number }) {
  return (
    <Card className="min-h-56 space-y-5 px-5 py-5 sm:px-6">
      <Skeleton className="h-6 w-48 max-w-full rounded-md" />
      {kind === 1 ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <Skeleton className="size-28 shrink-0 rounded-full" />
          <div className="w-full space-y-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-4 w-full rounded-md" />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4"
            >
              <Skeleton className="h-4 w-2/3 rounded-md" />
              <Skeleton className="h-4 w-16 rounded-md" />
            </div>
          ))}
        </div>
      )}
    </Card>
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
