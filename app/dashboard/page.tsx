import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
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
import { DashboardCockpitSection } from './_components/dashboard-cockpit-section';
import { DashboardAnalysisRegion } from './_components/dashboard-analysis-region';
import {
  DashboardAnnualPerformanceSection,
  DashboardInvestmentCapitalSection,
  DashboardKpiDetailsSection,
  DashboardUnrealizedGainsSection,
} from './_components/dashboard-deferred-sections';
import {
  DashboardOnboardingSection,
  DashboardSetupChecklistSection,
} from './_components/dashboard-onboarding-section';
import {
  DASHBOARD_ANALYSES,
  resolveDashboardAnalysis,
  type DashboardAnalysis,
} from './_components/dashboard-analysis';
import {
  loadDashboardCockpitServerData,
  type DashboardCockpitServerData,
} from './_services/dashboard-server-data';

export const metadata: Metadata = {
  title: 'Tableau de bord',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Renders the dashboard shell immediately, then streams dashboard sections in
 * top-to-bottom priority order.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ analysis?: string | string[] }>;
} = {}) {
  const activeAnalysis = resolveDashboardAnalysis(
    (await searchParams)?.analysis,
  );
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
  const secondaryDataPromise = setupStatus.hasAccount
    ? loadDashboardCockpitServerData(currentProfile.profile)
    : undefined;
  return (
    <AppShell user={user}>
      <AppPage className="dashboard-cockpit gap-5 lg:gap-6">
        <header className="pb-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Vue d’ensemble
          </h1>
        </header>

        {!setupStatus.hasAccount ? (
          <DashboardOnboardingSection />
        ) : (
          <>
            <DashboardSetupChecklistSection setupStatus={setupStatus} />

            <Suspense fallback={<DashboardMainWealthChartSectionSkeleton />}>
              <DashboardCockpitSection
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                profile={currentProfile.profile}
                secondaryDataPromise={secondaryDataPromise}
              />
            </Suspense>

            <DashboardAnalysisRegion activeAnalysis={activeAnalysis}>
              <DashboardAnalysisPanel
                activeAnalysis={activeAnalysis}
                profile={currentProfile.profile}
                secondaryDataPromise={secondaryDataPromise}
              />
            </DashboardAnalysisRegion>
          </>
        )}
      </AppPage>
    </AppShell>
  );
}

function DashboardAnalysisPanel({
  activeAnalysis,
  profile,
  secondaryDataPromise,
}: {
  activeAnalysis: DashboardAnalysis;
  profile: NonNullable<
    Awaited<ReturnType<typeof getCurrentProfile>>
  >['profile'];
  secondaryDataPromise?: Promise<DashboardCockpitServerData> | undefined;
}) {
  if (activeAnalysis === DASHBOARD_ANALYSES.allocation) {
    return (
      <section aria-label="Allocation" id="analysis-allocation">
        <Suspense fallback={<DashboardSmallCardSkeleton />}>
          <DashboardAllocationSection profileId={profile.id} />
        </Suspense>
      </section>
    );
  }

  if (activeAnalysis === DASHBOARD_ANALYSES.unrealizedGains) {
    return (
      <section aria-label="Plus-values" id="analysis-plus-values">
        <Suspense fallback={<DashboardUnrealizedGainsSectionSkeleton />}>
          <DashboardUnrealizedGainsSection
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            profile={profile}
          />
        </Suspense>
      </section>
    );
  }

  if (activeAnalysis === DASHBOARD_ANALYSES.cashFlows) {
    return (
      <section
        aria-label="Flux et revenus"
        id="analysis-flux"
        className="space-y-6"
      >
        <Suspense fallback={<DashboardSmallCardSkeleton />}>
          <DashboardActivitySection profile={profile} />
        </Suspense>
        <Suspense fallback={<DashboardInvestmentCapitalSectionSkeleton />}>
          <DashboardInvestmentCapitalSection
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            profile={profile}
          />
        </Suspense>
      </section>
    );
  }

  if (activeAnalysis === DASHBOARD_ANALYSES.tax) {
    return (
      <section aria-label="Fiscalité" id="analysis-fiscalite">
        <Suspense fallback={<DashboardKpiDetailsSectionSkeleton />}>
          <DashboardKpiDetailsSection
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            profile={profile}
          />
        </Suspense>
      </section>
    );
  }

  return (
    <section aria-label="Performance" id="analysis-performance">
      <Suspense fallback={<DashboardAnnualPerformanceSectionSkeleton />}>
        <DashboardAnnualPerformanceSection
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          profile={profile}
          secondaryDataPromise={secondaryDataPromise}
        />
      </Suspense>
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
