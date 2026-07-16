import {
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const DASHBOARD_KPI_SKELETON_KEYS = [
  'total-value',
  'net-contributions',
  'performance',
  'accounts',
] as const;
const DASHBOARD_GRID_LINE_KEYS = [
  'top',
  'upper-middle',
  'lower-middle',
  'bottom',
] as const;
const DASHBOARD_ALLOCATION_ROW_KEYS = [
  'leading',
  'middle',
  'trailing',
] as const;

/**
 * Loading state for the authenticated dashboard while session-backed data is
 * being resolved.
 */
export default function DashboardLoading() {
  return (
    <AppLoadingShell pageClassName="gap-6 lg:gap-7">
      <AppLoadingHeader eyebrowWidth="w-24" titleWidth="w-72" />
      <DashboardKpiStripSkeleton />
      <DashboardChartSkeleton />
      <section className="grid items-stretch gap-4 lg:grid-cols-3">
        <DashboardSmallMetricCardSkeleton />
        <DashboardSmallMetricCardSkeleton />
        <DashboardSmallMetricCardSkeleton />
      </section>
      <DashboardAnnualPerformanceSkeleton />
      <DashboardChartSkeleton />
      <section className="space-y-4">
        <DashboardSectionHeaderSkeleton />
        <DashboardAllocationCardSkeleton />
      </section>
      <DashboardChartSkeleton />
      <DashboardKpiDetailsSectionSkeleton />
    </AppLoadingShell>
  );
}

function DashboardKpiStripSkeleton() {
  return (
    <section className="grid overflow-hidden rounded-[1.5rem] border border-border bg-card md:grid-cols-2 xl:grid-cols-4 [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t md:[&>*:nth-child(2)]:border-t-0 md:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={DASHBOARD_KPI_SKELETON_KEYS[index]}
          className="min-w-0 px-5 py-4"
        >
          <div className="space-y-3">
            <Skeleton className="h-4 w-36 rounded-full" />
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
              <Skeleton className="h-7 w-44 rounded-full" />
              {index === 2 ? (
                <Skeleton className="h-4 w-14 rounded-full" />
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

function DashboardKpiDetailsSkeleton() {
  return (
    <Card className="px-6 py-5">
      <div className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-3">
          <DashboardKpiDetailPanelSkeleton actions={2} />
          <DashboardKpiDetailPanelSkeleton actions={1} />
          <div className="min-w-0 space-y-4 border-t border-border/70 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
            <div className="space-y-2">
              <Skeleton className="h-6 w-44 rounded-full" />
              <Skeleton className="h-4 w-64 max-w-full rounded-full" />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-4 w-12 rounded-full" />
                <Skeleton className="h-5 w-32 rounded-full" />
              </div>
              <div className="rounded-xl border border-border/70 px-3 py-3">
                <div className="flex items-center justify-between gap-4">
                  <Skeleton className="h-4 w-40 rounded-full" />
                  <Skeleton className="h-5 w-28 rounded-full" />
                </div>
                <Skeleton className="mt-2 h-4 w-36 rounded-full" />
              </div>
              <div className="border-t border-border/70 pt-3">
                <div className="flex items-center justify-between gap-4">
                  <Skeleton className="h-4 w-40 rounded-full" />
                  <Skeleton className="h-4 w-4 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function DashboardKpiDetailsSectionSkeleton() {
  return (
    <section className="space-y-4">
      <DashboardSectionHeaderSkeleton />
      <DashboardKpiDetailsSkeleton />
    </section>
  );
}

function DashboardSectionHeaderSkeleton() {
  return (
    <div className="max-w-3xl space-y-3 px-1">
      <Skeleton className="h-4 w-40 rounded-full" />
      <Skeleton className="h-7 w-72 rounded-full" />
      <Skeleton className="h-4 w-full max-w-xl rounded-full" />
    </div>
  );
}

function DashboardAnnualPerformanceSkeleton() {
  return (
    <Card className="min-w-0 overflow-hidden px-6 py-6">
      <div className="space-y-4">
        <Skeleton className="h-4 w-36 rounded-full" />
        <Skeleton className="h-8 w-48 rounded-full" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    </Card>
  );
}

function DashboardKpiDetailPanelSkeleton({ actions }: { actions: number }) {
  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-2">
        <Skeleton className="h-6 w-36 rounded-full" />
        <Skeleton className="h-4 w-full rounded-full" />
        <Skeleton className="h-4 w-4/5 rounded-full" />
      </div>
      <Skeleton className="h-7 w-40 rounded-full" />
      <div className="space-y-0 border-t border-border/70 pt-3">
        {Array.from({ length: actions }, (_, index) => (
          <div
            key={`kpi-action-${index + 1}`}
            className={index === 0 ? 'pb-3' : 'border-t border-border/70 pt-3'}
          >
            <div className="flex items-center justify-between gap-4 py-2">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-4 w-4 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DashboardSmallMetricCardSkeleton() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="h-8 w-44 rounded-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-4/5 rounded-full" />
          <Skeleton className="h-4 w-2/3 rounded-full" />
        </div>
        <div className="border-t border-border/70 pt-3">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-4 w-4 rounded-full" />
          </div>
        </div>
      </div>
    </Card>
  );
}

function DashboardChartSkeleton() {
  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-44 rounded-full" />
          <Skeleton className="h-8 w-40 rounded-full" />
          <Skeleton className="h-4 w-36 rounded-full" />
        </div>
        <Skeleton className="h-7 w-36 rounded-full" />
      </div>
      <div className="mt-5 h-[17.5rem] w-full rounded-xl border border-border/70 px-4 py-5">
        <div className="flex h-full gap-3">
          <div className="flex w-14 flex-col justify-between py-2">
            <Skeleton className="h-3 w-10 rounded-full" />
            <Skeleton className="h-3 w-12 rounded-full" />
            <Skeleton className="h-3 w-8 rounded-full" />
            <Skeleton className="h-3 w-11 rounded-full" />
          </div>
          <div className="relative min-w-0 flex-1">
            <div className="absolute inset-0 flex flex-col justify-between py-2">
              {DASHBOARD_GRID_LINE_KEYS.map((key) => (
                <Skeleton key={key} className="h-px w-full rounded-full" />
              ))}
            </div>
            <div className="absolute inset-x-0 top-[22%] h-[42%]">
              <svg
                aria-hidden="true"
                className="h-full w-full overflow-visible"
                data-testid="dashboard-chart-skeleton-line"
                preserveAspectRatio="none"
                viewBox="0 0 100 100"
              >
                <polyline
                  className="fill-none stroke-slate-400/35 dark:stroke-muted-foreground/16"
                  points="2,78 12,55 24,70 36,32 48,64 60,24 72,56 84,30 98,48"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                  strokeWidth="4.5"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
            <div className="absolute inset-x-0 bottom-0 flex justify-between">
              <Skeleton className="h-3 w-12 rounded-full" />
              <Skeleton className="h-3 w-12 rounded-full" />
              <Skeleton className="h-3 w-12 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function DashboardAllocationCardSkeleton() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-7 w-44 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-3/4 rounded-full" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-4">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-7 w-32 rounded-full" />
        </div>
        <div className="space-y-4">
          {DASHBOARD_ALLOCATION_ROW_KEYS.map((key) => (
            <div key={key} className="space-y-2">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-36 rounded-full" />
                  <Skeleton className="h-3 w-24 rounded-full" />
                </div>
                <Skeleton className="h-4 w-12 rounded-full" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
