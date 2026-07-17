import type { Metadata } from 'next';
import { ArrowRight, LockKeyhole } from 'lucide-react';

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
import {
  DashboardInvestmentCapitalView,
  DashboardKpiDetailsView,
  DashboardUnrealizedGainsView,
} from '@/app/dashboard/_components/dashboard-deferred-sections';
import {
  DashboardAnnualPerformanceTable,
  DashboardMainWealthChart,
} from '@/app/dashboard/_components/dashboard-deferred-sections-charts';
import { DashboardKpiSectionView } from '@/app/dashboard/_components/dashboard-kpi-section';

import {
  demoDashboardActivityData,
  demoDashboardAllocationData,
  demoDashboardKpiData,
  demoDashboardSecondaryData,
} from './demo-dashboard-data';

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
export default function DemoPage() {
  return (
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={APP_ROUTES.demo}
        source={ANALYTICS_SOURCES.public}
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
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
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                  Explorez Patriviz avec un portefeuille réaliste.
                </h1>
                <p className="max-w-2xl text-pretty text-base leading-7 text-zinc-300 sm:text-lg">
                  Cette démo présente un patrimoine fictif avec PEA,
                  assurance-vie, CTO, livrets, PER et crypto. Elle permet de
                  voir le produit sans créer de compte.
                </p>
              </div>
              <div className="flex max-w-lg flex-col gap-3 sm:flex-row">
                <SignInLinkButton
                  analyticsPathname={APP_ROUTES.demo}
                  analyticsSource={ANALYTICS_SOURCES.public}
                  className="sm:min-w-[14rem]"
                  label="Créer mon espace"
                />
                <AnalyticsActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                  destinationPathname={APP_ROUTES.home}
                  href={APP_ROUTES.home}
                  pathname={APP_ROUTES.demo}
                  source={ANALYTICS_SOURCES.public}
                  className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-background/70 px-5 text-sm font-semibold text-white transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                >
                  Retour à l&apos;accueil
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </AnalyticsActionLink>
              </div>
            </div>

            <Card className="px-6 py-6">
              <LockKeyhole aria-hidden="true" className="h-5 w-5 text-accent" />
              <div className="mt-5 space-y-2">
                <CardLabel>Lecture seule</CardLabel>
                <CardTitle size="lg">Aucune donnée réelle</CardTitle>
                <CardDescription>
                  Les montants, comptes et performances de cette page sont
                  inventés. Créez un espace pour renseigner vos propres comptes
                  et suivre votre patrimoine.
                </CardDescription>
              </div>
            </Card>
          </div>
        </section>

        <section
          aria-label="Tableau de bord démo"
          className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-6 lg:gap-7 lg:px-10"
        >
          <DashboardKpiSectionView
            data={demoDashboardKpiData}
            showDetails={false}
          />
          <DashboardMainWealthChart
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            data={demoDashboardSecondaryData}
          />
          <DashboardActivitySectionView data={demoDashboardActivityData} />
          <DashboardAnnualPerformanceTable
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            data={demoDashboardSecondaryData}
          />
          <DashboardUnrealizedGainsView
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            data={demoDashboardSecondaryData}
          />
          <DashboardAllocationSectionView
            accountCta={{
              description:
                'Les comptes de cette démonstration sont fictifs. Créez votre espace pour ajouter vos propres enveloppes et suivre vos données réelles.',
              href: APP_ROUTES.login,
              label: 'Créer mon espace',
              title: 'Passez à votre patrimoine',
            }}
            data={demoDashboardAllocationData}
          />
          <DashboardInvestmentCapitalView
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            data={demoDashboardSecondaryData}
          />
          <DashboardKpiDetailsView
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            kpiData={demoDashboardKpiData}
          />
        </section>
      </main>
    </>
  );
}
