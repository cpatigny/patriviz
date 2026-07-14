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
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { countPrismaPortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import { countPrismaActivePortfolioPositionsByProfileId } from '@/lib/portfolio/portfolio-position-repository';
import { countPrismaPortfolioTransactionsByProfileId } from '@/lib/portfolio/portfolio-transaction-repository';
import { countPrismaActivePortfolioValuationSnapshotsByProfileId } from '@/lib/portfolio/portfolio-valuation-repository';

import { DashboardActivitySection } from './_components/dashboard-activity-section';
import { DashboardAllocationSection } from './_components/dashboard-allocation-section';
import {
  DashboardAnnualPerformanceSection,
  DashboardInvestmentCapitalSection,
  DashboardKpiDetailsSection,
  DashboardMainWealthChartSection,
  DashboardUnrealizedGainsSection,
} from './_components/dashboard-deferred-sections';
import { DashboardKpiSection } from './_components/dashboard-kpi-section';
import {
  DashboardOnboardingSection,
  DashboardSetupChecklistSection,
} from './_components/dashboard-onboarding-section';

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
const DASHBOARD_ACTIVITY_SKELETON_KEYS = [
  'net-cash-contributions',
  'realized-result',
  'income-and-fees',
] as const;
const DASHBOARD_ALLOCATION_SKELETON_KEYS = [
  'asset-class',
  'account',
  'envelope',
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
  return (
    <AppShell user={user}>
      <AppPage className="gap-6 lg:gap-7">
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
              <DashboardKpiSection
                profile={currentProfile.profile}
                showDetails={false}
              />
            </Suspense>

            <Suspense fallback={<DashboardMainWealthChartSectionSkeleton />}>
              <DashboardMainWealthChartSection
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                profile={currentProfile.profile}
              />
            </Suspense>

            <Suspense fallback={<DashboardActivitySectionSkeleton />}>
              <DashboardActivitySection profile={currentProfile.profile} />
            </Suspense>

            <Suspense fallback={<DashboardAnnualPerformanceSectionSkeleton />}>
              <DashboardAnnualPerformanceSection
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                profile={currentProfile.profile}
              />
            </Suspense>

            <Suspense fallback={<DashboardUnrealizedGainsSectionSkeleton />}>
              <DashboardUnrealizedGainsSection
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                profile={currentProfile.profile}
              />
            </Suspense>

            <Suspense fallback={<DashboardAllocationSectionSkeleton />}>
              <DashboardAllocationSection
                profileId={currentProfile.profile.id}
              />
            </Suspense>

            <Suspense fallback={<DashboardInvestmentCapitalSectionSkeleton />}>
              <DashboardInvestmentCapitalSection
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                profile={currentProfile.profile}
              />
            </Suspense>

            <Suspense fallback={<DashboardKpiDetailsSectionSkeleton />}>
              <DashboardKpiDetailsSection
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                profile={currentProfile.profile}
              />
            </Suspense>
          </>
        )}
      </AppPage>
    </AppShell>
  );
}

function DashboardKpiSectionSkeleton() {
  return (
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
  );
}

function DashboardActivitySectionSkeleton() {
  return (
    <section className="space-y-4">
      <Card className="px-6 py-5">
        <div className="space-y-3">
          <Skeleton className="h-4 w-40 rounded-full" />
          <Skeleton className="h-7 w-56 rounded-full" />
          <Skeleton className="h-4 w-full max-w-xl rounded-full" />
        </div>
      </Card>
      <div className="grid items-stretch gap-4 lg:grid-cols-3">
        {DASHBOARD_ACTIVITY_SKELETON_KEYS.map((key) => (
          <DashboardSmallCardSkeleton key={key} />
        ))}
      </div>
    </section>
  );
}

function DashboardMainWealthChartSectionSkeleton() {
  return <DashboardChartCardSkeleton titleWidthClassName="w-44" />;
}

function DashboardAnnualPerformanceSectionSkeleton() {
  return (
    <Card className="min-w-0 overflow-hidden px-6 py-6">
      <div className="space-y-4">
        <Skeleton className="h-4 w-36 rounded-full" />
        <Skeleton className="h-8 w-48 rounded-full" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    </Card>
  );
}

function DashboardAllocationSectionSkeleton() {
  return (
    <section className="space-y-4">
      <Card className="px-6 py-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <Skeleton className="h-4 w-40 rounded-full" />
            <Skeleton className="h-7 w-56 rounded-full" />
            <Skeleton className="h-4 w-full max-w-xl rounded-full" />
          </div>
          <div className="flex gap-2">
            {DASHBOARD_ALLOCATION_SKELETON_KEYS.map((key) => (
              <Skeleton key={key} className="h-9 w-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-[20rem] w-full rounded-xl" />
        </div>
      </Card>
    </section>
  );
}

function DashboardUnrealizedGainsSectionSkeleton() {
  return (
    <section className="space-y-4">
      <DashboardSectionHeaderSkeleton
        labelWidthClassName="w-28"
        titleWidthClassName="w-64"
      />
      <DashboardChartCardSkeleton titleWidthClassName="w-44" />
    </section>
  );
}

function DashboardInvestmentCapitalSectionSkeleton() {
  return (
    <section className="space-y-4">
      <DashboardSectionHeaderSkeleton
        labelWidthClassName="w-36"
        titleWidthClassName="w-72"
      />
      <DashboardChartCardSkeleton titleWidthClassName="w-52" />
    </section>
  );
}

function DashboardKpiDetailsSectionSkeleton() {
  return (
    <section className="space-y-4">
      <DashboardSectionHeaderSkeleton
        labelWidthClassName="w-44"
        titleWidthClassName="w-72"
      />
      <Card className="px-6 py-5">
        <div className="grid gap-5 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <DashboardSmallCardSkeleton key={index} />
          ))}
        </div>
      </Card>
    </section>
  );
}

function DashboardSectionHeaderSkeleton({
  labelWidthClassName,
  titleWidthClassName,
}: {
  labelWidthClassName: string;
  titleWidthClassName: string;
}) {
  return (
    <div className="max-w-3xl space-y-3 px-1">
      <Skeleton className={`h-4 ${labelWidthClassName} rounded-full`} />
      <Skeleton className={`h-7 ${titleWidthClassName} rounded-full`} />
      <Skeleton className="h-4 w-full max-w-xl rounded-full" />
    </div>
  );
}

function DashboardChartCardSkeleton({
  titleWidthClassName,
}: {
  titleWidthClassName: string;
}) {
  return (
    <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
      <div className="space-y-5">
        <div className="space-y-3">
          <Skeleton className="h-4 w-40 rounded-full" />
          <Skeleton className={`h-8 ${titleWidthClassName} rounded-full`} />
          <Skeleton className="h-4 w-full max-w-md rounded-full" />
        </div>
        <Skeleton className="h-[17.5rem] w-full rounded-xl" />
      </div>
    </Card>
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
