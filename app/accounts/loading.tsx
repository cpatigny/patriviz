import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

import { AccountsRegisterSkeleton } from './_components/accounts-register-skeleton';

const KPI_SKELETON_KEYS = ['wealth', 'after-tax', 'cash', 'gain'] as const;

/** Loading state shaped as the accounts financial register. */
export default function AccountsLoading() {
  return (
    <AppLoadingShell>
      <AccountsHeaderSkeleton />
      <AccountsKpiSkeleton />
      <section aria-label="Registre des comptes" className="space-y-6">
        <AccountsToolbarSkeleton />
        <AccountsRegisterSkeleton />
      </section>
    </AppLoadingShell>
  );
}

function AccountsHeaderSkeleton() {
  return (
    <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
      <div className="max-w-3xl space-y-3">
        <Skeleton className="h-10 w-56 max-w-full rounded-lg sm:h-11" />
        <div className="max-w-[70ch] space-y-2">
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-4/5 rounded-md" />
        </div>
      </div>
      <Skeleton className="h-11 w-40 rounded-xl" />
    </header>
  );
}

function AccountsKpiSkeleton() {
  return (
    <section
      className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-[0_0.75rem_2.5rem_rgb(15_23_42/0.07)] sm:grid-cols-2 xl:grid-cols-4 dark:shadow-none [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t sm:[&>*:nth-child(2)]:border-t-0 sm:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l"
      data-testid="accounts-kpi-skeleton"
    >
      {KPI_SKELETON_KEYS.map((key) => (
        <div key={key} className="space-y-3 px-5 py-4">
          <Skeleton className="h-3.5 w-28 rounded-md" />
          <Skeleton className="h-7 w-36 rounded-md" />
          <Skeleton className="h-3.5 w-24 rounded-md" />
        </div>
      ))}
    </section>
  );
}

function AccountsToolbarSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-border pt-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex w-full max-w-72 gap-1 rounded-xl border border-border bg-card p-1 sm:w-auto">
        <Skeleton className="h-9 flex-1 rounded-lg sm:w-28" />
        <Skeleton className="h-9 flex-1 rounded-lg sm:w-32" />
      </div>
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center xl:w-full xl:max-w-[36rem] xl:justify-end">
        <Skeleton
          className="h-11 min-w-0 flex-1 rounded-lg"
          data-testid="accounts-search-skeleton"
        />
        <Skeleton className="h-11 w-full rounded-lg sm:w-28" />
      </div>
    </div>
  );
}
