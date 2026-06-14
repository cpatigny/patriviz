import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { BriefcaseBusiness } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import type { ProfileSummary } from '@/lib/auth/profile';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { formatCompactMoneyCurrency } from '@/lib/formatters/money';
import { countPrismaPortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import { countPrismaActivePortfolioPositionsByProfileId } from '@/lib/portfolio/portfolio-position-repository';
import { countPrismaPortfolioTransactionsByProfileId } from '@/lib/portfolio/portfolio-transaction-repository';
import { countPrismaActivePortfolioValuationSnapshotsByProfileId } from '@/lib/portfolio/portfolio-valuation-repository';

import { DashboardActivitySection } from './_components/dashboard-activity-section';
import { DashboardAllocationSection } from './_components/dashboard-allocation-section';
import {
  DashboardDeferredSections,
  DashboardDeferredSectionsLoading,
} from './_components/dashboard-deferred-sections';
import { DashboardKpiSection } from './_components/dashboard-kpi-section';
import {
  DashboardOnboardingSection,
  DashboardSetupChecklistSection,
} from './_components/dashboard-onboarding-section';
import { loadDashboardSecondaryServerData } from './_services/dashboard-server-data';

export const metadata: Metadata = {
  title: 'Tableau de bord',
  robots: {
    index: false,
    follow: false,
  },
};

const DASHBOARD_KPI_SECTION_SKELETON_KEYS = [
  'total-value',
  'net-contributions',
  'performance',
  'accounts',
] as const;
const DASHBOARD_KPI_PANEL_SKELETON_KEYS = [
  'portfolio',
  'flows',
  'performance',
] as const;

/**
 * Renders the dashboard shell immediately, then streams dashboard sections in
 * top-to-bottom priority order.
 */
export default async function DashboardPage() {
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const [
    portfolioAccountCount,
    portfolioPositionCount,
    portfolioTransactionCount,
    valuationSnapshotCount,
  ] = await Promise.all([
    countPrismaPortfolioAccountsByProfileId(currentProfile.profile.id),
    countPrismaActivePortfolioPositionsByProfileId(currentProfile.profile.id),
    countPrismaPortfolioTransactionsByProfileId(currentProfile.profile.id),
    countPrismaActivePortfolioValuationSnapshotsByProfileId(
      currentProfile.profile.id,
    ),
  ]);
  const setupStatus = {
    hasAccount: portfolioAccountCount > 0,
    hasOperation: portfolioTransactionCount > 0,
    hasPosition: portfolioPositionCount > 0,
    hasValuation: valuationSnapshotCount > 0,
  };
  const yearPerformanceBadge = setupStatus.hasValuation
    ? await loadDashboardYearPerformanceBadge({
        currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
        profile: currentProfile.profile,
      })
    : null;

  return (
    <AppShell user={user}>
      <AppPage className="gap-4 lg:gap-4">
        <header className="border-b border-border pb-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-3xl space-y-4">
              <div className="space-y-2">
                <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                  Vue d’ensemble
                </p>
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Votre patrimoine
                </h1>
              </div>
              <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
                Ajoutez vos comptes, puis renseignez supports, liquidités et
                soldes pour suivre leur évolution au même endroit.
              </p>
            </div>

            {yearPerformanceBadge ? (
              <span className="inline-flex w-fit max-w-full shrink-0 self-start rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent sm:mt-10">
                {yearPerformanceBadge}
              </span>
            ) : null}
          </div>
          {setupStatus.hasAccount ? (
            <div className="mt-5 flex sm:justify-start">
              <ActionLink
                href={APP_ROUTES.accounts}
                size="compact"
                variant="surface"
                className="w-full sm:w-auto"
                iconStart={
                  <BriefcaseBusiness aria-hidden="true" className="h-4 w-4" />
                }
              >
                Gérer mes comptes
              </ActionLink>
            </div>
          ) : null}
        </header>

        {!setupStatus.hasAccount ? (
          <DashboardOnboardingSection />
        ) : (
          <>
            <DashboardSetupChecklistSection setupStatus={setupStatus} />

            <Suspense fallback={<DashboardKpiSectionSkeleton />}>
              <DashboardKpiSection profile={currentProfile.profile} />
            </Suspense>

            <Suspense fallback={<DashboardActivitySectionSkeleton />}>
              <DashboardActivitySection profile={currentProfile.profile} />
            </Suspense>

            <Suspense
              fallback={
                <DashboardDeferredSectionsLoading
                  currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                />
              }
            >
              <DashboardDeferredSections
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                profile={currentProfile.profile}
              />
            </Suspense>

            <Suspense fallback={<DashboardAllocationSectionSkeleton />}>
              <DashboardAllocationSection
                profileId={currentProfile.profile.id}
              />
            </Suspense>
          </>
        )}
      </AppPage>
    </AppShell>
  );
}

/**
 * Builds the compact current-year performance label displayed in the dashboard
 * header, using the same annual-performance data as the detailed section.
 *
 * @param currency Currency used for compact money formatting.
 * @param profile Profile whose dashboard performance should be loaded.
 * @returns Signed current-year gain/loss label, or null when unavailable.
 */
async function loadDashboardYearPerformanceBadge({
  currency,
  profile,
}: {
  currency: string;
  profile: ProfileSummary;
}) {
  const dashboardData = await loadDashboardSecondaryServerData(profile);
  const currentYear = new Date().getUTCFullYear();
  const currentYearPerformance = dashboardData.annualPerformanceRows.find(
    (row) => row.year === currentYear,
  );

  if (!currentYearPerformance?.gainLossAmount) {
    return null;
  }

  return `${formatSignedCompactCurrency(
    Number(currentYearPerformance.gainLossAmount),
    currency,
  )} cette année`;
}

function DashboardKpiSectionSkeleton() {
  return (
    <>
      <section className="grid overflow-hidden rounded-[1.5rem] border border-border bg-card md:grid-cols-2 xl:grid-cols-4 [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t md:[&>*:nth-child(2)]:border-t-0 md:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={DASHBOARD_KPI_SECTION_SKELETON_KEYS[index]}
            className="min-w-0 px-5 py-4"
          >
            <div className="space-y-3">
              <Skeleton className="h-4 w-36 rounded-full" />
              <Skeleton className="h-7 w-44 rounded-full" />
            </div>
          </div>
        ))}
      </section>
      <Card className="px-6 py-5">
        <div className="space-y-5">
          <Skeleton className="h-4 w-44 rounded-full" />
          <div className="grid gap-5 lg:grid-cols-3">
            {DASHBOARD_KPI_PANEL_SKELETON_KEYS.map((key) => (
              <div key={key} className="space-y-3">
                <Skeleton className="h-6 w-36 rounded-full" />
                <Skeleton className="h-4 w-full rounded-full" />
                <Skeleton className="h-4 w-4/5 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </Card>
    </>
  );
}

function formatSignedCompactCurrency(amount: number, currency: string) {
  if (amount === 0) {
    return formatCompactMoneyCurrency(0, currency);
  }

  const formattedAmount = formatCompactMoneyCurrency(
    Math.abs(amount),
    currency,
  );

  return amount > 0 ? `+${formattedAmount}` : `-${formattedAmount}`;
}

function DashboardActivitySectionSkeleton() {
  return (
    <section className="grid items-stretch gap-4 lg:grid-cols-2">
      <DashboardSmallCardSkeleton />
      <DashboardSmallCardSkeleton />
    </section>
  );
}

function DashboardAllocationSectionSkeleton() {
  return (
    <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <DashboardSmallCardSkeleton />
      <DashboardSmallCardSkeleton />
      <DashboardSmallCardSkeleton />
      <DashboardSmallCardSkeleton />
    </section>
  );
}

function DashboardSmallCardSkeleton() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <Skeleton className="h-4 w-28 rounded-full" />
        <Skeleton className="h-7 w-44 rounded-full" />
        <Skeleton className="h-4 w-full rounded-full" />
        <Skeleton className="h-4 w-3/4 rounded-full" />
      </div>
    </Card>
  );
}
