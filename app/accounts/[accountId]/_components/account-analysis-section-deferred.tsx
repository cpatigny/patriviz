'use client';

/**
 * @fileoverview Concurrent primary chart data and bundle loading.
 */

import { lazy, Suspense, useState } from 'react';
import { useAccountDetailChartData } from '../_hooks/use-account-detail-chart-data';

import { AccountAnalysisSkeleton } from './account-analysis-skeleton';

import type { AccountAnalysisSectionProps } from './account-analysis-section';

const DeferredAccountAnalysisSection = lazy(() =>
  import('./account-analysis-section').then((module) => ({
    default: module.AccountAnalysisSectionView,
  })),
);

/**
 * Starts primary data independently of the lazy chart bundle. Secondary
 * timeline work starts only when detailed analyses are opened.
 *
 * @param props Server-derived account analysis props.
 * @returns Dynamically loaded account analysis widgets.
 */
export function AccountAnalysisSectionDeferred(
  props: AccountAnalysisSectionProps,
) {
  const [detailsAccountId, setDetailsAccountId] = useState<string | null>(null);
  const chartData = useAccountDetailChartData({
    accountId: props.accountId,
    chartDataVersion: props.chartDataVersion,
    hasAnyValuationSnapshots: props.hasAnyValuationSnapshots,
    initialAccountValuationTimeline: props.initialAccountValuationTimeline,
    loadInvestmentValue: detailsAccountId === props.accountId,
  });

  return (
    <Suspense fallback={<AccountAnalysisSkeleton />}>
      <DeferredAccountAnalysisSection
        {...props}
        chartData={chartData}
        onDetailsOpen={() => setDetailsAccountId(props.accountId)}
      />
    </Suspense>
  );
}
