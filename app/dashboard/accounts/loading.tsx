import {
  AppLoadingCardGrid,
  AppLoadingHeader,
  AppLoadingShell,
} from '@/components/app/app-loading-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading state for the portfolio accounts list while profile and account data
 * are read from persistence.
 */
export default function DashboardAccountsLoading() {
  return (
    <AppLoadingShell>
      <AppLoadingHeader eyebrowWidth="w-24" titleWidth="w-80" action />
      <section className="space-y-4">
        <Skeleton className="h-8 w-28 rounded-full" />
        <AppLoadingCardGrid count={3} />
      </section>
    </AppLoadingShell>
  );
}
