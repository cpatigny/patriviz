import {
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading state for the authenticated dashboard while session-backed data is
 * being resolved.
 */
export default function DashboardLoading() {
  return (
    <AppLoadingShell pageClassName="gap-4 lg:gap-4">
      <AppLoadingHeader eyebrowWidth="w-24" titleWidth="w-72" />
      <section className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
        <DashboardMetricCardSkeleton />
        <DashboardMetricCardSkeleton />
        <DashboardMetricCardSkeleton />
        <DashboardMetricCardSkeleton />
      </section>
      <DashboardChartSkeleton />
      <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <DashboardAllocationCardSkeleton />
        <DashboardAccountsCardSkeleton />
      </section>
    </AppLoadingShell>
  );
}

function DashboardMetricCardSkeleton() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="h-8 w-44 rounded-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-4/5 rounded-full" />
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
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-px w-full rounded-full" />
              ))}
            </div>
            <div className="absolute inset-x-0 top-[22%] h-[42%]">
              <Skeleton className="absolute left-[2%] top-[58%] h-2 w-[28%] rotate-[-8deg] rounded-full" />
              <Skeleton className="absolute left-[28%] top-[43%] h-2 w-[24%] rotate-[-16deg] rounded-full" />
              <Skeleton className="absolute left-[50%] top-[34%] h-2 w-[24%] rotate-[10deg] rounded-full" />
              <Skeleton className="absolute left-[72%] top-[41%] h-2 w-[25%] rotate-[-6deg] rounded-full" />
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
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="space-y-2">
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

function DashboardAccountsCardSkeleton() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-20 rounded-full" />
          <Skeleton className="h-7 w-56 max-w-full rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-4/5 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-11 w-40 rounded-xl" />
      </div>
    </Card>
  );
}
