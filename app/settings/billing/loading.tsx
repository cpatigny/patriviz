import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Card, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading state for the billing settings route while subscription and quota
 * usage are resolved.
 */
export default function BillingSettingsLoading() {
  return (
    <AppLoadingShell pageClassName="max-w-4xl">
      <header className="border-b border-border pb-6">
        <div className="max-w-3xl space-y-4">
          <Skeleton className="h-9 w-48 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-full" />
            <Skeleton className="h-10 w-44 rounded-full" />
          </div>
          <div className="max-w-2xl space-y-2">
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-4/5 rounded-full" />
          </div>
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <BillingPlanCardLoading />
        <BillingChangePlanCardLoading />
      </section>
    </AppLoadingShell>
  );
}

function BillingPlanCardLoading() {
  return (
    <Card>
      <CardHeader layout="split" className="border-b border-border px-6 py-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-24 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-40 rounded-full" />
            <Skeleton className="h-4 w-96 max-w-full rounded-full" />
            <Skeleton className="h-4 w-72 max-w-full rounded-full" />
          </div>
        </div>
        <Skeleton className="h-8 w-28 rounded-full" />
      </CardHeader>

      <div className="border-b border-border px-6 py-5">
        <div className="space-y-1">
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="h-7 w-20 rounded-full" />
        </div>
      </div>

      <div className="space-y-5 px-6 py-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36 rounded-full" />
          <Skeleton className="h-4 w-96 max-w-full rounded-full" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <BillingUsageCardLoading />
          <BillingUsageCardLoading />
        </div>
      </div>
    </Card>
  );
}

function BillingUsageCardLoading() {
  return (
    <div className="rounded-[1rem] border border-border bg-background px-4 py-4 shadow-sm dark:bg-card">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36 rounded-full" />
          <Skeleton className="h-4 w-48 rounded-full" />
        </div>
        <Skeleton className="h-7 w-16 rounded-full" />
      </div>
      <Skeleton className="mt-4 h-2 w-full rounded-full" />
    </div>
  );
}

function BillingChangePlanCardLoading() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-7 w-40 rounded-full" />
          <Skeleton className="h-4 w-96 max-w-full rounded-full" />
          <Skeleton className="h-4 w-72 max-w-full rounded-full" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-6 w-96 max-w-full rounded-full" />
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-11 w-40 rounded-xl" />
            <Skeleton className="h-11 w-32 rounded-xl" />
          </div>
        </div>
      </div>
    </Card>
  );
}
