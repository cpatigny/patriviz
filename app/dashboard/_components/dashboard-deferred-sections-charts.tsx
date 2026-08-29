'use client';

/**
 * @fileoverview Below-the-fold dashboard charts and performance table.
 */

import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { UnrealizedGainEvolutionChart } from '@/components/portfolio/unrealized-gain-evolution-chart';

import type { DashboardSecondaryServerData } from '../_services/dashboard-server-data';
import { InvestmentValueChart } from './investment-value-chart';
import { WealthEvolutionChart } from './wealth-evolution-chart';

export type DashboardDeferredSectionsChartsProps = {
  currency: string;
  data: DashboardSecondaryServerData;
};

/**
 * Renders dashboard performance widgets from server-derived data.
 *
 * @param currency Currency used by dashboard chart and table values.
 * @param data Deferred dashboard performance data.
 * @returns Dashboard charts and annual performance table.
 */
export function DashboardDeferredSectionsCharts({
  currency,
  data,
}: DashboardDeferredSectionsChartsProps) {
  return (
    <>
      <DashboardMainWealthChart currency={currency} data={data} />
      <DashboardSupplementaryCharts currency={currency} data={data} />
      <DashboardAnnualPerformanceTable currency={currency} data={data} />
    </>
  );
}

export function DashboardMainWealthChart({
  currency,
  data,
}: DashboardDeferredSectionsChartsProps) {
  return (
    <WealthEvolutionChart currency={currency} timeline={data.wealthTimeline} />
  );
}

export function DashboardAnnualPerformanceTable({
  currency,
  data,
}: DashboardDeferredSectionsChartsProps) {
  return (
    <AnnualPerformanceSection
      cardLabel={null}
      currency={currency}
      description="Comparez, année par année, la valeur de départ, les apports et le gain ou la perte estimée."
      rows={data.annualPerformanceRows}
      scope="portfolio"
      title="Performance par année"
    />
  );
}

export function DashboardSupplementaryCharts({
  currency,
  data,
}: DashboardDeferredSectionsChartsProps) {
  return (
    <>
      <DashboardInvestmentValueChart currency={currency} data={data} />
      <DashboardUnrealizedGainEvolutionChart currency={currency} data={data} />
    </>
  );
}

export function DashboardInvestmentValueChart({
  currency,
  data,
}: DashboardDeferredSectionsChartsProps) {
  return (
    <InvestmentValueChart
      currency={currency}
      timeline={data.capitalInvestmentTimeline ?? data.investmentValueTimeline}
    />
  );
}

export function DashboardUnrealizedGainEvolutionChart({
  currency,
  data,
}: DashboardDeferredSectionsChartsProps) {
  return (
    <UnrealizedGainEvolutionChart
      currency={currency}
      scope="portfolio"
      timeline={data.investmentValueTimeline}
    />
  );
}
