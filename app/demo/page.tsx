import type { Metadata } from 'next';
import { ArrowRight, CircleCheck } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { SignInLinkButton } from '@/components/auth/sign-in-link-button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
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

const demoNextSteps = [
  'Créer une première enveloppe: PEA, CTO, assurance-vie, livret ou crypto.',
  'Ajouter un support, un solde ou une ligne suivie.',
  'Renseigner une première valorisation pour alimenter le tableau de bord.',
] as const;

export const metadata: Metadata = {
  title: 'Démo tableau de bord patrimoine',
  description:
    'Explorez une démo Patriviz avec un portefeuille fictif pour voir le suivi de patrimoine, les allocations, les performances et les plus-values.',
  alternates: {
    canonical: APP_ROUTES.demo,
  },
  openGraph: {
    title: 'Démo tableau de bord patrimoine | Patriviz',
    description:
      'Explorez Patriviz avec un portefeuille fictif avant de créer votre espace.',
    url: APP_ROUTES.demo,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
};

/**
 * Public demo page showing Patriviz dashboard components with fictional data.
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
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={APP_ROUTES.demo}
        source={ANALYTICS_SOURCES.public}
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-foreground">
        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-6 px-6 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.42fr)] lg:px-10 lg:py-12">
            <div className="space-y-5">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1.5 text-sm font-medium text-accent">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-accent"
                />
                <span>Démo avec données fictives</span>
              </div>
              <div className="max-w-3xl space-y-4">
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
                  Voyez le tableau de bord avant d’ajouter vos propres données.
                </h1>
                <p className="max-w-2xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
                  Cette démo présente un patrimoine fictif avec PEA,
                  assurance-vie, CTO, livrets, PER et crypto. Elle montre ce que
                  Patriviz construit à partir des comptes, supports, opérations
                  et valorisations que vous choisissez de renseigner.
                </p>
              </div>
              <div className="flex max-w-lg flex-col gap-3 sm:flex-row">
                <SignInLinkButton
                  analyticsPathname={APP_ROUTES.demo}
                  analyticsSource={ANALYTICS_SOURCES.public}
                  className="sm:min-w-[14rem]"
                  label="Créer mon tableau de bord"
                />
                <AnalyticsActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                  destinationPathname={APP_ROUTES.home}
                  href={APP_ROUTES.home}
                  pathname={APP_ROUTES.demo}
                  source={ANALYTICS_SOURCES.public}
                  className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-background/70 px-5 text-sm font-semibold text-foreground transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
                >
                  Retour à l&apos;accueil
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </AnalyticsActionLink>
              </div>
            </div>

            <Card className="px-6 py-6">
              <div className="space-y-2">
                <CardLabel>Prochaine étape</CardLabel>
                <CardTitle size="lg">
                  Passer du fictif à votre patrimoine
                </CardTitle>
                <CardDescription>
                  Les montants, comptes et performances de cette page sont
                  inventés. Après inscription, le chemin le plus court consiste
                  à renseigner un premier compte et sa valeur actuelle.
                </CardDescription>
              </div>
              <ul className="mt-5 grid gap-3">
                {demoNextSteps.map((step) => (
                  <li key={step} className="flex items-start gap-3 text-sm">
                    <CircleCheck
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    />
                    <span className="text-muted-foreground">{step}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        <section
          aria-label="Tableau de bord démo"
          className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-6 lg:gap-7 lg:px-10"
        >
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
                <DashboardActivitySectionView
                  data={demoDashboardActivityData}
                />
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
        </section>
      </main>
    </>
  );
}
