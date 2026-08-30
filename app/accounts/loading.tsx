import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

const KPI_SKELETON_KEYS = ['wealth', 'after-tax', 'cash', 'gain'] as const;
const REGISTER_ROW_SKELETON_KEYS = [1, 2, 3, 4, 5] as const;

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
      className="grid overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-[0_0.75rem_2.5rem_rgb(15_23_42/0.07)] md:grid-cols-2 xl:grid-cols-4 dark:shadow-none [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t md:[&>*:nth-child(2)]:border-t-0 md:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l"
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
    <div className="flex min-w-0 flex-col gap-3 border-y border-border py-4 xl:flex-row xl:items-center xl:justify-between">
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

function AccountsRegisterSkeleton() {
  return (
    <section
      aria-label="Comptes en cours de chargement"
      className="min-w-0 space-y-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <Skeleton className="h-5 w-32 rounded-md" />
          <Skeleton className="h-3.5 w-5 rounded-md" />
        </div>
        <Skeleton className="h-4 w-24 rounded-md" />
      </div>
      <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card">
        <div className="hidden grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem] gap-x-5 border-b border-border bg-muted/35 px-4 py-2.5 min-[75rem]:grid">
          <Skeleton className="h-3 w-16 rounded-md" />
          <Skeleton className="h-3 w-20 justify-self-end rounded-md" />
          <Skeleton className="h-3 w-24 justify-self-end rounded-md" />
          <Skeleton className="h-3 w-20 justify-self-end rounded-md" />
        </div>
        <div>
          {REGISTER_ROW_SKELETON_KEYS.map((key) => (
            <AccountRegisterRowSkeleton key={key} />
          ))}
        </div>
      </div>
    </section>
  );
}

function AccountRegisterRowSkeleton() {
  return (
    <div
      className="grid min-w-0 grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_1.5rem] gap-x-3 gap-y-3 border-b border-border px-4 py-3.5 last:border-b-0 min-[75rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem] min-[75rem]:items-center min-[75rem]:gap-x-5"
      data-testid="account-register-row-skeleton"
    >
      <div
        className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 min-[75rem]:col-start-1 min-[75rem]:row-start-1"
        data-testid="account-identity-skeleton"
      >
        <Skeleton className="size-9 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-32 max-w-full rounded-md" />
          <Skeleton className="h-3.5 w-24 max-w-full rounded-md" />
        </div>
      </div>
      <div
        className="col-start-2 row-start-1 min-w-0 text-right min-[75rem]:col-start-2 min-[75rem]:row-start-1"
        data-testid="account-latest-value-skeleton"
      >
        <Skeleton className="ml-auto h-3 w-16 rounded-md min-[75rem]:sr-only" />
        <Skeleton className="mt-0.5 ml-auto h-4 w-20 rounded-md min-[75rem]:mt-0" />
      </div>
      <div
        className="col-start-2 row-start-2 min-w-0 text-right min-[75rem]:col-start-3 min-[75rem]:row-start-1"
        data-testid="account-gain-skeleton"
      >
        <Skeleton className="ml-auto h-3 w-20 rounded-md min-[75rem]:sr-only" />
        <Skeleton className="mt-0.5 ml-auto h-4 w-24 rounded-md min-[75rem]:mt-0" />
        <Skeleton className="mt-0.5 ml-auto h-3 w-16 rounded-md" />
      </div>
      <div
        className="col-start-1 row-start-2 min-w-0 min-[75rem]:col-start-4 min-[75rem]:row-start-1"
        data-testid="account-valuation-skeleton"
      >
        <Skeleton className="h-3 w-16 rounded-md min-[75rem]:sr-only" />
        <Skeleton className="mt-0.5 h-3.5 w-28 max-w-full rounded-md min-[75rem]:mt-0" />
      </div>
      <div
        className="col-start-3 row-span-2 row-start-1 flex size-6 items-center justify-center self-center min-[75rem]:col-start-5 min-[75rem]:row-span-1 min-[75rem]:row-start-1"
        data-testid="account-row-action-skeleton"
      >
        <Skeleton className="size-4 rounded-md" />
      </div>
    </div>
  );
}
