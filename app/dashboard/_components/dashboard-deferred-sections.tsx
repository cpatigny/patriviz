/**
 * @fileoverview Streamed dashboard sections kept out of the critical shell.
 */

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';
import type { ProfileSummary } from '@/lib/auth/profile';
import { captureServerError } from '@/lib/observability/server-error-tracking';

import {
  loadDashboardKpiServerData,
  loadDashboardSecondaryServerData,
  type DashboardSecondaryServerData,
} from '../_services/dashboard-server-data';
import { DashboardDeferredSectionsClient } from './dashboard-deferred-sections-client';
import { DashboardKpiDetailsCard } from './dashboard-kpi-details-card';
import {
  DashboardAnnualPerformanceTable,
  DashboardInvestmentValueChart,
  DashboardMainWealthChart,
  DashboardUnrealizedGainEvolutionChart,
} from './dashboard-deferred-sections-charts';

type DashboardDeferredSectionsProps = {
  currency: string;
  profile: ProfileSummary;
};

/**
 * Streams expensive dashboard sections after the critical dashboard response.
 *
 * @param currency Currency used by dashboard chart and table values.
 * @param profile Authenticated profile used to scope deferred dashboard reads.
 * @returns Deferred performance sections with a stable error state.
 */
export async function DashboardDeferredSections({
  currency,
  profile,
}: DashboardDeferredSectionsProps) {
  let data: DashboardSecondaryServerData;

  try {
    data = await loadDashboardSecondaryServerData(profile);
  } catch (error) {
    captureServerError(error, {
      event: 'dashboard.secondary.load_failed',
      operation: 'load_dashboard_secondary_data',
      route: '/dashboard',
    });

    return (
      <DashboardDeferredSectionsError message="Les données de performance n'ont pas pu être chargées pour le moment." />
    );
  }

  return <DashboardDeferredSectionsClient currency={currency} data={data} />;
}

export function DashboardDeferredSectionsLoading({
  currency,
}: {
  currency: string;
}) {
  return (
    <>
      <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Évolution du patrimoine</CardLabel>
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Capital investi et valeur actuelle</CardLabel>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Évolution des plus-values</CardLabel>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <AnnualPerformanceSection
        currency={currency}
        loading
        rows={[]}
        scope="portfolio"
      />
    </>
  );
}

/**
 * Streams the primary wealth evolution chart before secondary dashboard data.
 *
 * @param currency Currency used by dashboard chart values.
 * @param profile Authenticated profile used to scope deferred dashboard reads.
 * @returns Primary wealth evolution chart, or a stable error card.
 */
export async function DashboardMainWealthChartSection({
  currency,
  profile,
}: DashboardDeferredSectionsProps) {
  const data = await loadDashboardSecondaryDataOrNull();

  if (!data) {
    return (
      <DashboardDeferredSectionsError message="L’évolution du patrimoine n'a pas pu être chargée pour le moment." />
    );
  }

  return <DashboardMainWealthChart currency={currency} data={data} />;

  async function loadDashboardSecondaryDataOrNull() {
    try {
      return await loadDashboardSecondaryServerData(profile);
    } catch (error) {
      captureServerError(error, {
        event: 'dashboard.primary_chart.load_failed',
        operation: 'load_dashboard_secondary_data',
        route: '/dashboard',
      });

      return null;
    }
  }
}

/**
 * Streams the annual performance table after movement summary cards.
 *
 * @param currency Currency used by dashboard table values.
 * @param profile Authenticated profile used to scope deferred dashboard reads.
 * @returns Annual performance table, or a stable error card.
 */
export async function DashboardAnnualPerformanceSection({
  currency,
  profile,
}: DashboardDeferredSectionsProps) {
  const data = await loadDashboardSecondaryDataOrNull();

  if (!data) {
    return (
      <DashboardDeferredSectionsError message="La performance annuelle n'a pas pu être chargée pour le moment." />
    );
  }

  return <DashboardAnnualPerformanceTable currency={currency} data={data} />;

  async function loadDashboardSecondaryDataOrNull() {
    try {
      return await loadDashboardSecondaryServerData(profile);
    } catch (error) {
      captureServerError(error, {
        event: 'dashboard.annual_performance.load_failed',
        operation: 'load_dashboard_secondary_data',
        route: '/dashboard',
      });

      return null;
    }
  }
}

/**
 * Streams unrealized-gain analysis after annual performance.
 *
 * @param currency Currency used by dashboard chart values.
 * @param profile Authenticated profile used to scope dashboard reads.
 * @returns Unrealized-gain chart, or a stable error card.
 */
export async function DashboardUnrealizedGainsSection({
  currency,
  profile,
}: DashboardDeferredSectionsProps) {
  const data = await loadDashboardSecondaryDataOrNull();

  if (!data) {
    return (
      <DashboardDeferredSectionsError message="L’évolution des plus-values n'a pas pu être chargée pour le moment." />
    );
  }

  return <DashboardUnrealizedGainsView currency={currency} data={data} />;

  async function loadDashboardSecondaryDataOrNull() {
    try {
      return await loadDashboardSecondaryServerData(profile);
    } catch (error) {
      captureServerError(error, {
        event: 'dashboard.unrealized_gains.load_failed',
        operation: 'load_dashboard_secondary_data',
        route: '/dashboard',
      });

      return null;
    }
  }
}

/**
 * Streams invested-capital analysis after the allocation section.
 *
 * @param currency Currency used by dashboard chart values.
 * @param profile Authenticated profile used to scope dashboard reads.
 * @returns Invested-capital chart, or a stable error card.
 */
export async function DashboardInvestmentCapitalSection({
  currency,
  profile,
}: DashboardDeferredSectionsProps) {
  const data = await loadDashboardSecondaryDataOrNull();

  if (!data) {
    return (
      <DashboardDeferredSectionsError message="Le capital investi n'a pas pu être chargé pour le moment." />
    );
  }

  return <DashboardInvestmentCapitalView currency={currency} data={data} />;

  async function loadDashboardSecondaryDataOrNull() {
    try {
      return await loadDashboardSecondaryServerData(profile);
    } catch (error) {
      captureServerError(error, {
        event: 'dashboard.investment_capital.load_failed',
        operation: 'load_dashboard_secondary_data',
        route: '/dashboard',
      });

      return null;
    }
  }
}

/**
 * Streams KPI detail explanations after analytical dashboard sections.
 *
 * @param currency Currency used by dashboard detail values.
 * @param profile Authenticated profile used to scope dashboard reads.
 * @returns KPI detail section.
 */
export async function DashboardKpiDetailsSection({
  currency,
  profile,
}: DashboardDeferredSectionsProps) {
  const kpiData = await loadDashboardKpiServerData(profile);

  return <DashboardKpiDetailsView currency={currency} kpiData={kpiData} />;
}

/**
 * Renders unrealized-gain analysis from already-loaded data.
 *
 * @param currency Currency used by dashboard chart values.
 * @param data Deferred dashboard performance data.
 * @returns Unrealized-gain dashboard section.
 */
export function DashboardUnrealizedGainsView({
  currency,
  data,
}: {
  currency: string;
  data: DashboardSecondaryServerData;
}) {
  return (
    <DashboardResponsiveAnalysisSection
      label="Plus-values"
      title="Évolution des plus-values latentes"
      description="Suivez la part de performance encore non réalisée, en montant ou en pourcentage du capital mesuré."
      mobileActionLabel="Voir l’évolution"
    >
      <DashboardUnrealizedGainEvolutionChart currency={currency} data={data} />
    </DashboardResponsiveAnalysisSection>
  );
}

/**
 * Renders invested-capital analysis from already-loaded data.
 *
 * @param currency Currency used by dashboard chart values.
 * @param data Deferred dashboard performance data.
 * @returns Invested-capital dashboard section.
 */
export function DashboardInvestmentCapitalView({
  currency,
  data,
}: {
  currency: string;
  data: DashboardSecondaryServerData;
}) {
  return (
    <DashboardResponsiveAnalysisSection
      label="Capital investi"
      title="Capital investi et valorisation"
      description="Comparez ce que vous avez investi à la valeur actuelle des placements valorisés."
      mobileActionLabel="Voir l’analyse"
    >
      <DashboardInvestmentValueChart currency={currency} data={data} />
    </DashboardResponsiveAnalysisSection>
  );
}

/**
 * Renders KPI detail explanations from already-loaded data.
 *
 * @param currency Currency used by dashboard detail values.
 * @param kpiData Current KPI data backing detail panels.
 * @returns KPI detail section for dashboard and demo pages.
 */
export function DashboardKpiDetailsView({
  currency,
  kpiData,
}: {
  currency: string;
  kpiData: Awaited<ReturnType<typeof loadDashboardKpiServerData>>;
}) {
  return (
    <DashboardResponsiveAnalysisSection
      label="Détail des indicateurs"
      title="Comprendre les indicateurs clés"
      description="Retrouvez les répartitions et hypothèses qui expliquent les quatre indicateurs de synthèse."
      mobileActionLabel="Voir les détails"
    >
      <DashboardKpiDetailsCard
        cashBalanceBreakdown={kpiData.cashBalanceBreakdown}
        currency={currency}
        currentWealth={kpiData.currentWealth}
        estimatedAt={kpiData.estimatedAt}
        taxEstimateSummary={kpiData.taxEstimateSummary}
        unrealizedGainLoss={kpiData.unrealizedGainLoss}
        unrealizedGainLossBreakdown={kpiData.unrealizedGainLossBreakdown}
        unrealizedGainTaxEstimateSummary={
          kpiData.unrealizedGainTaxEstimateSummary
        }
        showHeader={false}
      />
    </DashboardResponsiveAnalysisSection>
  );
}

function DashboardResponsiveAnalysisSection({
  children,
  description,
  label,
  mobileActionLabel,
  title,
}: {
  children: ReactNode;
  description: string;
  label: string;
  mobileActionLabel: string;
  title: string;
}) {
  return (
    <>
      <section className="md:hidden">
        <details className="group rounded-[1.5rem] border border-border bg-card px-5 py-5">
          <summary className="cursor-pointer list-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 [&::-webkit-details-marker]:hidden">
            <div className="space-y-3">
              <DashboardSectionHeader
                label={label}
                title={title}
                description={description}
              />
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-medium text-foreground transition group-open:border-app-divider-accent-soft group-open:bg-app-accent-muted/30 dark:bg-white/[0.03] dark:text-zinc-200 dark:group-open:border-border dark:group-open:bg-white/[0.04]">
                <span>{mobileActionLabel}</span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 text-muted-foreground transition group-open:rotate-180"
                />
              </div>
            </div>
          </summary>
          <div className="mt-4 border-t border-border/70 pt-4">{children}</div>
        </details>
      </section>

      <section className="hidden space-y-4 md:block">
        <DashboardSectionHeader
          label={label}
          title={title}
          description={description}
        />
        {children}
      </section>
    </>
  );
}

function DashboardSectionHeader({
  description,
  label,
  title,
}: {
  description: string;
  label: string;
  title: string;
}) {
  return (
    <div className="max-w-3xl space-y-2 px-1">
      <CardLabel>{label}</CardLabel>
      <CardTitle size="lg">{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </div>
  );
}

function DashboardDeferredSectionsError({ message }: { message: string }) {
  return (
    <Card className="min-w-0 overflow-hidden px-6 py-6">
      <div className="space-y-2">
        <CardLabel>Performance</CardLabel>
        <CardTitle size="lg">Données indisponibles</CardTitle>
        <CardDescription>{message}</CardDescription>
      </div>
    </Card>
  );
}
