'use client';

/**
 * @fileoverview Deferred chart data loading for the account detail route.
 */

import { useEffect, useState } from 'react';

import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';

import {
  loadAccountInvestmentValueChartDataAction,
  loadAccountValuationChartDataAction,
  type AccountInvestmentValueChartDataActionResult,
  type AccountValuationChartDataActionResult,
} from '../_actions/account-chart-actions';

type VersionedChartDataResult<TResult> = {
  result: TResult;
  version: string;
};

/**
 * Loads account chart data that was intentionally deferred from the initial
 * server payload.
 *
 * @param accountId Account whose chart timelines should be loaded.
 * @param chartDataVersion Server-derived freshness key for chart inputs.
 * @param hasAnyValuationSnapshots Whether the account has valuation history.
 * @param initialAccountValuationTimeline Timeline already included in the
 * initial server payload.
 * @returns Chart data, loading flags, and error messages for analysis widgets.
 */
export function useAccountDetailChartData({
  accountId,
  chartDataVersion,
  hasAnyValuationSnapshots,
  initialAccountValuationTimeline,
}: {
  accountId: string;
  chartDataVersion?: string | undefined;
  hasAnyValuationSnapshots: boolean;
  initialAccountValuationTimeline: readonly PortfolioAccountValuationTimelinePoint[];
}) {
  const chartDataVersionKey = createChartDataVersionKey({
    accountId,
    chartDataVersion,
  });
  const [loadedChartDataResult, setLoadedChartDataResult] =
    useState<VersionedChartDataResult<AccountValuationChartDataActionResult> | null>(
      null,
    );
  const [loadedInvestmentValueDataResult, setLoadedInvestmentValueDataResult] =
    useState<VersionedChartDataResult<AccountInvestmentValueChartDataActionResult> | null>(
      null,
    );

  useEffect(() => {
    if (
      !hasAnyValuationSnapshots ||
      initialAccountValuationTimeline.length > 0
    ) {
      return;
    }

    let isMounted = true;

    void loadAccountValuationChartDataAction(accountId).then((result) => {
      if (isMounted) {
        setLoadedChartDataResult({
          result,
          version: chartDataVersionKey,
        });
      }
    });

    return () => {
      isMounted = false;
    };
  }, [
    accountId,
    chartDataVersionKey,
    hasAnyValuationSnapshots,
    initialAccountValuationTimeline.length,
  ]);

  useEffect(() => {
    if (!hasAnyValuationSnapshots) {
      return;
    }

    let isMounted = true;

    void loadAccountInvestmentValueChartDataAction(accountId).then((result) => {
      if (isMounted) {
        setLoadedInvestmentValueDataResult({
          result,
          version: chartDataVersionKey,
        });
      }
    });

    return () => {
      isMounted = false;
    };
  }, [accountId, chartDataVersionKey, hasAnyValuationSnapshots]);

  const currentLoadedChartDataResult =
    hasAnyValuationSnapshots &&
    loadedChartDataResult?.version === chartDataVersionKey
      ? loadedChartDataResult.result
      : null;
  const currentLoadedInvestmentValueDataResult =
    hasAnyValuationSnapshots &&
    loadedInvestmentValueDataResult?.version === chartDataVersionKey
      ? loadedInvestmentValueDataResult.result
      : null;

  const chartDataResult = getAccountValuationChartDataResult(
    initialAccountValuationTimeline,
    currentLoadedChartDataResult,
  );
  const chartData = getSuccessfulAccountChartData(chartDataResult);

  return {
    accountValuationTimeline: chartData?.accountValuationTimeline ?? [],
    accountValuationTimelineError:
      getAccountValuationTimelineError(chartDataResult),
    accountValuationTimelineLoading:
      hasAnyValuationSnapshots && chartDataResult === null,
    investmentValueTimeline: getInvestmentValueTimeline(
      currentLoadedInvestmentValueDataResult,
    ),
    investmentValueTimelineError: getInvestmentValueTimelineError(
      currentLoadedInvestmentValueDataResult,
    ),
    investmentValueTimelineLoading:
      hasAnyValuationSnapshots &&
      currentLoadedInvestmentValueDataResult === null,
  };
}

function createChartDataVersionKey({
  accountId,
  chartDataVersion,
}: {
  accountId: string;
  chartDataVersion: string | undefined;
}) {
  return `${accountId}:${chartDataVersion ?? 'default'}`;
}

function getSuccessfulAccountChartData(
  chartDataResult: AccountValuationChartDataActionResult | null,
) {
  if (chartDataResult?.status !== 'success') {
    return null;
  }

  return chartDataResult.data;
}

function getAccountValuationTimelineError(
  chartDataResult: AccountValuationChartDataActionResult | null,
) {
  if (chartDataResult?.status !== 'error') {
    return null;
  }

  return chartDataResult.message;
}

function getInvestmentValueTimeline(
  chartDataResult: AccountInvestmentValueChartDataActionResult | null,
): PortfolioInvestmentValueTimelinePoint[] {
  if (chartDataResult?.status !== 'success') {
    return [];
  }

  return chartDataResult.data.investmentValueTimeline;
}

function getInvestmentValueTimelineError(
  chartDataResult: AccountInvestmentValueChartDataActionResult | null,
) {
  if (chartDataResult?.status !== 'error') {
    return null;
  }

  return chartDataResult.message;
}

function getAccountValuationChartDataResult(
  initialAccountValuationTimeline: readonly PortfolioAccountValuationTimelinePoint[],
  loadedChartDataResult: AccountValuationChartDataActionResult | null,
): AccountValuationChartDataActionResult | null {
  if (initialAccountValuationTimeline.length === 0) {
    return loadedChartDataResult;
  }

  return {
    data: {
      accountValuationTimeline: [...initialAccountValuationTimeline],
    },
    status: 'success',
  };
}
