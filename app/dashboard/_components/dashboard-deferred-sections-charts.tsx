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
      <WealthEvolutionChart
        currency={currency}
        timeline={data.wealthTimeline}
      />
      <InvestmentValueChart
        currency={currency}
        timeline={data.investmentValueTimeline}
      />
      <UnrealizedGainEvolutionChart
        currency={currency}
        scope="portfolio"
        timeline={data.investmentValueTimeline}
      />
      <AnnualPerformanceSection
        currency={currency}
        rows={data.annualPerformanceRows}
        scope="portfolio"
      />
    </>
  );
}
