import {
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const ACCOUNT_CARD_SKELETON_KEYS = [
  'primary',
  'secondary',
  'tertiary',
] as const;

/**
 * Loading state for the portfolio accounts list while profile and account data
 * are read from persistence.
 */
export default function AccountsLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-24" titleWidth="w-80" action />
      <section className="space-y-4">
        <AccountsTabsSkeleton />
        <AccountsCardGridSkeleton />
      </section>
    </AppLoadingShell>
  );
}

function AccountsTabsSkeleton() {
  return (
    <div className="flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[28.125rem]:gap-1 min-[28.125rem]:rounded-xl min-[28.125rem]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5">
      <AccountTabSkeleton active />
      <AccountTabSkeleton />
    </div>
  );
}

function AccountTabSkeleton({ active = false }: { active?: boolean }) {
  return (
    <div
      className={
        active
          ? 'flex flex-1 items-center justify-center gap-1.5 rounded-md bg-app-accent-muted px-1.5 py-1 min-[28.125rem]:rounded-lg min-[28.125rem]:px-3 min-[28.125rem]:py-1.5 sm:rounded-xl sm:px-4 sm:py-2.5'
          : 'flex flex-1 items-center justify-center gap-1.5 rounded-md px-1.5 py-1 min-[28.125rem]:rounded-lg min-[28.125rem]:px-3 min-[28.125rem]:py-1.5 sm:rounded-xl sm:px-4 sm:py-2.5'
      }
    >
      <Skeleton className="h-4 w-4 rounded-full" />
      <Skeleton className="h-4 w-10 rounded-full sm:w-12" />
      <Skeleton className="h-4 w-5 rounded-full" />
    </div>
  );
}

function AccountsCardGridSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {ACCOUNT_CARD_SKELETON_KEYS.map((key) => (
        <Card key={key} className="px-6 py-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24 rounded-full" />
                <Skeleton className="h-7 w-44 rounded-full" />
              </div>
              <Skeleton className="h-11 w-11 rounded-full" />
            </div>

            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-4 rounded-full" />
              <Skeleton className="h-4 w-48 max-w-[80%] rounded-full" />
            </div>

            <Skeleton className="h-11 w-40 rounded-xl" />
          </div>
        </Card>
      ))}
    </div>
  );
}
