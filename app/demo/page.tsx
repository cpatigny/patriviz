import type { Metadata } from 'next';
import { AppPage } from '@/components/app/app-page';

import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { PUBLIC_PAGE_INTENTS } from '@/lib/seo/public-page-intents';
import { DashboardActivitySectionView } from '@/app/dashboard/_components/dashboard-activity-section';
import { DashboardAllocationSectionView } from '@/app/dashboard/_components/dashboard-allocation-section';
import { DashboardCockpitView } from '@/app/dashboard/_components/dashboard-cockpit-section';
import { DashboardAnalysisRegion } from '@/app/dashboard/_components/dashboard-analysis-region';
import {
  DashboardInvestmentCapitalView,
  DashboardKpiDetailsView,
  DashboardUnrealizedGainsView,
} from '@/app/dashboard/_components/dashboard-deferred-sections';
import { DashboardAnnualPerformanceTable } from '@/app/dashboard/_components/dashboard-deferred-sections-charts';
import {
  DASHBOARD_ANALYSES,
  resolveDashboardAnalysis,
} from '@/app/dashboard/_components/dashboard-analysis';

import {
  demoDashboardActivityData,
  demoDashboardAllocationData,
  demoDashboardCockpitData,
  demoDashboardKpiData,
  demoDashboardSecondaryData,
} from './demo-dashboard-data';
import { DemoShell } from './demo-shell';

const DEMO_INTENT = PUBLIC_PAGE_INTENTS[APP_ROUTES.demo];

export const metadata: Metadata = {
  title: DEMO_INTENT.title,
  description: DEMO_INTENT.description,
  alternates: {
    canonical: APP_ROUTES.demo,
  },
  openGraph: {
    title: `${DEMO_INTENT.title} | Patriviz`,
    description: DEMO_INTENT.description,
    url: APP_ROUTES.demo,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
};

/**
 * Public read-only dashboard backed only by fictional portfolio data.
 */
export default async function DemoPage({
  searchParams,
}: {
  searchParams?: Promise<{ analysis?: string | string[] }>;
} = {}) {
  const activeAnalysis = resolveDashboardAnalysis(
    (await searchParams)?.analysis,
  );

  return (
    <DemoShell>
      <AppPage className="dashboard-cockpit gap-5 lg:gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Vue d’ensemble
          </h1>
          <span className="text-xs text-muted-foreground">
            Démo · Données fictives · Lecture seule
          </span>
        </header>
        <DashboardCockpitView
          allocationData={demoDashboardAllocationData}
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          kpiData={demoDashboardKpiData}
          secondaryData={demoDashboardCockpitData}
        />
        <DashboardAnalysisRegion
          activeAnalysis={activeAnalysis}
          basePath={APP_ROUTES.demo}
        >
          {activeAnalysis === DASHBOARD_ANALYSES.performance ? (
            <DashboardAnnualPerformanceTable
              currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
              data={demoDashboardSecondaryData}
            />
          ) : null}
          {activeAnalysis === DASHBOARD_ANALYSES.allocation ? (
            <DashboardAllocationSectionView
              data={demoDashboardAllocationData}
            />
          ) : null}
          {activeAnalysis === DASHBOARD_ANALYSES.unrealizedGains ? (
            <DashboardUnrealizedGainsView
              currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
              data={demoDashboardSecondaryData}
              kpiData={demoDashboardKpiData}
            />
          ) : null}
          {activeAnalysis === DASHBOARD_ANALYSES.cashFlows ? (
            <>
              <DashboardActivitySectionView data={demoDashboardActivityData} />
              <DashboardInvestmentCapitalView
                currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
                data={demoDashboardSecondaryData}
              />
            </>
          ) : null}
          {activeAnalysis === DASHBOARD_ANALYSES.tax ? (
            <DashboardKpiDetailsView
              currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
              kpiData={demoDashboardKpiData}
            />
          ) : null}
        </DashboardAnalysisRegion>
      </AppPage>
    </DemoShell>
  );
}
