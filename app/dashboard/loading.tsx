import {
  AppLoadingCardGrid,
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
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-24" titleWidth="w-80" action />
      <Card className="px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-44 rounded-full" />
            <Skeleton className="h-8 w-40 rounded-full" />
            <Skeleton className="h-4 w-32 rounded-full" />
          </div>
          <Skeleton className="h-7 w-36 rounded-full" />
        </div>
        <div className="mt-5 h-[280px] w-full rounded-xl border border-border/70 p-4">
          <div className="flex h-full items-end gap-3">
            <Skeleton className="h-1/3 flex-1 rounded-t-md" />
            <Skeleton className="h-2/5 flex-1 rounded-t-md" />
            <Skeleton className="h-1/2 flex-1 rounded-t-md" />
            <Skeleton className="h-3/5 flex-1 rounded-t-md" />
            <Skeleton className="h-4/5 flex-1 rounded-t-md" />
            <Skeleton className="h-3/4 flex-1 rounded-t-md" />
          </div>
        </div>
      </Card>
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)]">
        <AppLoadingCardGrid count={1} columnsClassName="" />
        <AppLoadingCardGrid count={2} columnsClassName="" />
      </section>
    </AppLoadingShell>
  );
}
