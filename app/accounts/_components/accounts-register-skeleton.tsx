import { Skeleton } from '@/components/ui/skeleton';

const REGISTER_ROW_SKELETON_KEYS = [1, 2, 3, 4, 5] as const;

/** Loading placeholder that preserves the financial register geometry. */
export function AccountsRegisterSkeleton() {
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
      <div className="min-w-0 overflow-visible rounded-none border-0 bg-transparent sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-card">
        <div className="hidden grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem] gap-x-5 border-b border-border bg-muted/35 px-4 py-2.5 min-[75rem]:grid">
          <Skeleton className="h-3 w-16 rounded-md" />
          <Skeleton className="h-3 w-20 justify-self-end rounded-md" />
          <Skeleton className="h-3 w-24 justify-self-end rounded-md" />
          <Skeleton className="h-3 w-20 justify-self-end rounded-md" />
        </div>
        <div className="space-y-3 sm:space-y-0">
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
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_2.75rem] gap-x-3 gap-y-3 overflow-hidden rounded-2xl border border-border bg-card px-4 py-3.5 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_2.75rem] sm:rounded-none sm:border-0 sm:border-b sm:border-border sm:last:border-b-0 min-[75rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem] min-[75rem]:items-center min-[75rem]:gap-x-5"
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
        className="col-span-2 col-start-1 row-start-2 min-w-0 border-t border-border/70 pt-3 text-left sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:border-t-0 sm:pt-0 sm:text-right min-[75rem]:col-start-2 min-[75rem]:row-start-1"
        data-testid="account-latest-value-skeleton"
      >
        <Skeleton className="ml-auto h-3 w-16 rounded-md min-[75rem]:sr-only" />
        <Skeleton className="mt-0.5 ml-auto h-4 w-20 rounded-md min-[75rem]:mt-0" />
      </div>
      <div
        className="col-span-2 col-start-1 row-start-3 min-w-0 border-t border-border/70 pt-3 text-left sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:border-t-0 sm:pt-0 sm:text-right min-[75rem]:col-start-3 min-[75rem]:row-start-1"
        data-testid="account-gain-skeleton"
      >
        <Skeleton className="ml-auto h-3 w-20 rounded-md min-[75rem]:sr-only" />
        <Skeleton className="mt-0.5 ml-auto h-4 w-24 rounded-md min-[75rem]:mt-0" />
        <Skeleton className="mt-0.5 ml-auto h-3 w-16 rounded-md" />
      </div>
      <div
        className="col-span-2 col-start-1 row-start-4 min-w-0 border-t border-border/70 pt-3 sm:col-span-1 sm:row-start-2 sm:border-t-0 sm:pt-0 min-[75rem]:col-start-4 min-[75rem]:row-start-1"
        data-testid="account-valuation-skeleton"
      >
        <Skeleton className="h-3 w-16 rounded-md min-[75rem]:sr-only" />
        <Skeleton className="mt-0.5 h-3.5 w-28 max-w-full rounded-md min-[75rem]:mt-0" />
      </div>
      <div
        className="col-start-2 row-start-1 hidden size-11 items-center justify-center self-center justify-self-end sm:col-start-3 sm:flex min-[75rem]:col-start-5 min-[75rem]:size-6"
        data-testid="account-row-action-skeleton"
      >
        <Skeleton className="size-4 rounded-md" />
      </div>
      <div
        className="col-span-2 col-start-1 row-start-5 flex items-center justify-between border-t border-border/70 pt-3 sm:hidden"
        data-testid="account-mobile-cta-skeleton"
      >
        <Skeleton className="h-4 w-24 rounded-md" />
        <Skeleton className="size-4 rounded-md" />
      </div>
    </div>
  );
}
