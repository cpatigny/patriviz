/**
 * @fileoverview Streamed dashboard sections kept out of the critical shell.
 */

import type { ReactNode } from 'react';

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
import { formatMoneyCurrency } from '@/lib/formatters/money';
import { centsToMoneyAmount } from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';

import {
  CurrentWealthTaxDetailsTrigger,
  getCurrentWealthTaxDisplay,
} from './current-wealth-card';
import { UnrealizedGainLossAccountBreakdown } from './unrealized-gain-loss-account-breakdown';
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

type DashboardAnnualPerformanceSectionProps = DashboardDeferredSectionsProps & {
  secondaryDataPromise?: Promise<DashboardSecondaryServerData> | undefined;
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
            <CardLabel size="md">Apports nets et patrimoine total</CardLabel>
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
  secondaryDataPromise,
}: DashboardAnnualPerformanceSectionProps) {
  const data = await loadDashboardSecondaryDataOrNull();

  if (!data) {
    return (
      <DashboardDeferredSectionsError message="La performance annuelle n'a pas pu être chargée pour le moment." />
    );
  }

  return <DashboardAnnualPerformanceTable currency={currency} data={data} />;

  async function loadDashboardSecondaryDataOrNull() {
    try {
      return await (secondaryDataPromise ??
        loadDashboardSecondaryServerData(profile));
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
  const result = await loadDashboardDataOrNull();

  if (!result) {
    return (
      <DashboardDeferredSectionsError message="L’évolution des plus-values n'a pas pu être chargée pour le moment." />
    );
  }

  return (
    <DashboardUnrealizedGainsView
      currency={currency}
      data={result.data}
      kpiData={result.kpiData}
    />
  );

  async function loadDashboardDataOrNull() {
    try {
      const [data, kpiData] = await Promise.all([
        loadDashboardSecondaryServerData(profile),
        loadDashboardKpiServerData(profile),
      ]);

      return { data, kpiData };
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
      <DashboardDeferredSectionsError message="Les apports nets n'ont pas pu être chargés pour le moment." />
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
  kpiData,
}: {
  currency: string;
  data: DashboardSecondaryServerData;
  kpiData: Awaited<ReturnType<typeof loadDashboardKpiServerData>>;
}) {
  const taxSummary = kpiData.unrealizedGainTaxEstimateSummary;
  const displayedNetGainCents = taxSummary
    ? taxSummary.afterTaxGainForEstimableAccountsCents +
      taxSummary.grossGainForNotEstimableAccountsCents
    : null;
  const contributors = [...kpiData.unrealizedGainLossBreakdown]
    .sort(
      (left, right) =>
        Math.abs(Number(right.grossValue)) - Math.abs(Number(left.grossValue)),
    )
    .slice(0, 5);
  const grossGain = kpiData.unrealizedGainLoss;

  return (
    <DashboardResponsiveAnalysisSection
      title="Plus-values latentes"
      description="Mesurez l’écart entre le prix de revient et la valeur actuelle, puis suivez son évolution dans le temps."
    >
      <Card className="overflow-hidden">
        <div className="grid border-b border-border md:grid-cols-2 md:divide-x md:divide-border">
          <DashboardAnalysisMetric
            label="Plus-value brute"
            value={
              grossGain?.amount == null
                ? '—'
                : formatMoneyCurrency(grossGain.amount, currency)
            }
            description={
              grossGain?.rate == null
                ? 'Prix de revient incomplet ou indisponible.'
                : `${new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 }).format(grossGain.rate)} du prix de revient mesuré.`
            }
          />
          <DashboardAnalysisMetric
            label="Net estimé"
            value={
              displayedNetGainCents == null
                ? '—'
                : formatMoneyCurrency(
                    centsToMoneyAmount(displayedNetGainCents),
                    currency,
                  )
            }
            description={
              taxSummary?.hasPartialOrNonEstimableAccounts
                ? 'Estimation fiscale partielle.'
                : 'Après fiscalité estimée sur les comptes calculables.'
            }
          />
        </div>
        <div className="px-5 py-5 sm:px-6">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <CardTitle size="lg">Principaux comptes</CardTitle>
            <span className="text-xs text-muted-foreground">
              Brut · net estimé
            </span>
          </div>
          <div className="divide-y divide-border">
            {contributors.map((row) => (
              <div
                className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-5"
                key={row.accountId}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.accountName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {row.secondaryLabel}
                  </p>
                </div>
                <p className="font-mono text-sm tabular-nums text-foreground">
                  {formatMoneyCurrency(row.grossValue, currency)}
                </p>
                <p className="font-mono text-sm tabular-nums text-muted-foreground">
                  {row.afterTaxGainCents == null
                    ? '—'
                    : formatMoneyCurrency(
                        centsToMoneyAmount(row.afterTaxGainCents),
                        currency,
                      )}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-border pt-3">
            <UnrealizedGainLossAccountBreakdown
              currency={currency}
              rows={kpiData.unrealizedGainLossBreakdown}
              showDivider={false}
              triggerLabel="Voir par compte"
            />
          </div>
        </div>
      </Card>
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
      title="Apports et patrimoine total"
      description="Comparez le capital versé à la valeur du patrimoine pour distinguer l’effort d’épargne de son évolution."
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
  const taxSummary = kpiData.taxEstimateSummary;

  if (!taxSummary) {
    return (
      <DashboardResponsiveAnalysisSection
        title="Fiscalité estimée et hypothèses"
        description="Contrôlez la couverture de l’estimation, les hypothèses retenues et leur effet sur la valeur nette."
      >
        <Card className="px-5 py-6 sm:px-6">
          <CardTitle size="lg">Estimation indisponible</CardTitle>
          <CardDescription className="mt-2">
            Complétez les données fiscales et les valorisations de vos comptes
            pour obtenir cette analyse.
          </CardDescription>
        </Card>
      </DashboardResponsiveAnalysisSection>
    );
  }

  const taxDisplay = getCurrentWealthTaxDisplay(taxSummary, currency);
  const computedAccounts = taxSummary.accountEstimates.filter(
    (account) => account.afterTaxValueCents !== null,
  ).length;
  const estimatedTaxCents = taxSummary.accountEstimates.reduce(
    (total, account) => total + (account.estimatedTaxCents ?? 0),
    0,
  );

  return (
    <DashboardResponsiveAnalysisSection
      title="Fiscalité estimée et hypothèses"
      description="Contrôlez la couverture de l’estimation, les hypothèses retenues et leur effet sur la valeur nette."
    >
      <Card className="overflow-hidden">
        <div className="grid border-b border-border md:grid-cols-3 md:divide-x md:divide-border">
          <DashboardAnalysisMetric
            label="Valeur brute"
            value={formatMoneyCurrency(
              centsToMoneyAmount(taxSummary.grossTotalValueCents),
              currency,
            )}
          />
          <DashboardAnalysisMetric
            label="Valeur nette estimée"
            value={taxDisplay.amount}
            description={taxDisplay.status}
          />
          <DashboardAnalysisMetric
            label="Impact fiscal estimé"
            value={formatMoneyCurrency(
              centsToMoneyAmount(estimatedTaxCents),
              currency,
            )}
            description="Écart estimé en cas de liquidation aujourd’hui."
          />
        </div>
        <div className="px-5 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
            <div className="space-y-1">
              <CardTitle size="lg">Couverture fiscale</CardTitle>
              <CardDescription>
                {computedAccounts} comptes calculés sur{' '}
                {taxSummary.accountEstimates.length}
              </CardDescription>
            </div>
            <CurrentWealthTaxDetailsTrigger
              currency={currency}
              estimatedAt={kpiData.estimatedAt}
              taxEstimateSummary={taxSummary}
              triggerLabel="Comprendre l’estimation"
            />
          </div>
          <div className="divide-y divide-border">
            {taxSummary.accountEstimates.map((account) => (
              <div
                className="grid gap-2 py-4 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-5"
                key={account.accountId ?? account.accountName}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {account.accountName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {account.ruleLabel}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Brut
                  </p>
                  <p className="font-mono text-sm tabular-nums text-foreground">
                    {formatMoneyCurrency(
                      centsToMoneyAmount(account.grossValueCents),
                      currency,
                    )}
                  </p>
                </div>
                <div className="sm:min-w-32 sm:text-right">
                  <p className="text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Net estimé
                  </p>
                  <p className="font-mono text-sm tabular-nums text-foreground">
                    {account.afterTaxValueCents == null
                      ? '—'
                      : formatMoneyCurrency(
                          centsToMoneyAmount(account.afterTaxValueCents),
                          currency,
                        )}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </DashboardResponsiveAnalysisSection>
  );
}

function DashboardAnalysisMetric({
  description,
  label,
  value,
}: {
  description?: string;
  label: string;
  value: string;
}) {
  return (
    <div className="space-y-2 px-5 py-5 sm:px-6">
      <CardLabel>{label}</CardLabel>
      <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
        {value}
      </p>
      {description ? <CardDescription>{description}</CardDescription> : null}
    </div>
  );
}

function DashboardResponsiveAnalysisSection({
  children,
  description,
  title,
}: {
  children: ReactNode;
  description: string;
  title: string;
}) {
  return (
    <section className="space-y-4">
      <DashboardSectionHeader title={title} description={description} />
      {children}
    </section>
  );
}

function DashboardSectionHeader({
  description,
  title,
}: {
  description: string;
  title: string;
}) {
  return (
    <div className="max-w-3xl space-y-2 px-1">
      <CardTitle size="xl">{title}</CardTitle>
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
