/** @fileoverview Shared loading geometry for the account detail workspace. */

import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

import { AccountDetailNavigationSkeleton } from './account-detail-navigation';
import { AccountAnalysisSkeleton } from './account-analysis-skeleton';
export { AccountAnalysisSkeleton } from './account-analysis-skeleton';

const ACCOUNT_REGISTER_ROW_KEYS = [
  'first-register-row',
  'second-register-row',
  'third-register-row',
] as const;

/**
 * Renders the full route-level account-detail loading state in the same
 * reading order as the loaded workspace.
 *
 * @returns App-shell loading UI for an account detail route.
 */
export function AccountDetailLoadingShell() {
  return (
    <AppLoadingShell>
      <div
        aria-busy="true"
        aria-label="Chargement du compte"
        className="flex flex-col gap-8 lg:gap-10"
        role="status"
      >
        <AccountHeaderSkeleton />
        <AccountOverviewSkeleton />
        <AccountDetailContentSkeleton />
      </div>
    </AppLoadingShell>
  );
}

/**
 * Reserves the account identity and action area while account metadata loads.
 *
 * @returns Header-shaped account-detail loading UI.
 */
export function AccountHeaderSkeleton() {
  return (
    <header
      className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between"
      data-account-detail-loading-region="header"
    >
      <div className="max-w-3xl space-y-3">
        <Skeleton className="h-4 w-28 rounded-full" />
        <Skeleton className="h-10 w-72 max-w-full rounded-full" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-4 w-44 rounded-full" />
          <Skeleton className="h-4 w-48 rounded-full" />
        </div>
        <div className="max-w-2xl space-y-2 pt-1">
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-4/5 rounded-full" />
        </div>
      </div>
      <AccountHeaderActionsSkeleton />
    </header>
  );
}

/**
 * Reserves only the account action area for the header's Suspense boundary.
 *
 * @returns Action-group loading UI.
 */
export function AccountHeaderActionsSkeleton() {
  return (
    <div className="flex flex-row items-center gap-2 sm:justify-end sm:gap-3">
      <Skeleton className="h-11 w-24 rounded-xl sm:h-10 sm:w-36" />
      <Skeleton className="h-11 w-20 rounded-xl sm:h-10 sm:w-10" />
    </div>
  );
}

/**
 * Reserves a single adaptive financial strip without assuming an account
 * family or a fixed count of financial metrics.
 *
 * @returns Summary-strip loading UI.
 */
export function AccountSummaryStripSkeleton() {
  return (
    <section
      className="overflow-hidden rounded-[1.5rem] border border-border bg-card px-5 shadow-[0_0.75rem_2.5rem_rgb(15_23_42/0.07)] dark:shadow-none"
      data-account-detail-loading-region="summary"
      data-testid="account-summary-strip-skeleton"
    >
      <div className="max-w-md py-5">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-8 w-48 max-w-full rounded-full" />
          <Skeleton className="h-4 w-4/5 rounded-full" />
        </div>
      </div>
    </section>
  );
}

/**
 * Reserves the summary and primary chart without inventing a contextual notice.
 *
 * @returns Overview loading UI for route-level loading states.
 */
export function AccountOverviewSkeleton() {
  return (
    <section className="space-y-5 sm:space-y-6">
      <AccountSummaryStripSkeleton />
      <div
        className="space-y-5 sm:space-y-6"
        data-account-detail-loading-region="overview"
        data-testid="account-overview-skeleton"
      >
        <AccountAnalysisSkeleton />
      </div>
    </section>
  );
}

/**
 * Reserves the default account register without inferring an account family or
 * the data that will populate the selected section.
 *
 * @returns Register-shaped loading UI.
 */
export function AccountRegisterSkeleton() {
  return (
    <section
      className="space-y-4"
      data-account-detail-loading-region="register"
      data-testid="account-register-skeleton"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
        <Skeleton className="h-9 w-40 rounded-xl" />
      </div>
      <div className="divide-y overflow-hidden rounded-xl border border-border bg-card">
        {ACCOUNT_REGISTER_ROW_KEYS.map((key) => (
          <div
            key={key}
            className="grid gap-3 px-4 py-4 min-[52rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_7rem] min-[52rem]:items-center"
          >
            <div className="space-y-2">
              <Skeleton className="h-5 w-48 max-w-full rounded-full" />
              <Skeleton className="h-4 w-32 max-w-full rounded-full" />
            </div>
            <Skeleton className="h-4 w-36 max-w-full rounded-full" />
            <Skeleton className="h-5 w-24 rounded-full min-[52rem]:justify-self-end" />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Keeps route and Suspense account-section loading states in the same wrapper
 * and sibling rhythm as the loaded account navigation.
 *
 * @returns Navigation and register loading group.
 */
export function AccountDetailContentSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <AccountDetailNavigationSkeleton />
      <AccountRegisterSkeleton />
    </div>
  );
}
