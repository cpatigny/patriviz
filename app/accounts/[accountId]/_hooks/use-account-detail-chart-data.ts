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

/**
 * Loads account chart data that was intentionally deferred from the initial
 * server payload.
 *
 * @param accountId Account whose chart timelines should be loaded.
 * @param hasAnyValuationSnapshots Whether the account has valuation history.
 * @param initialAccountValuationTimeline Timeline already included in the
 * initial server payload.
 * @returns Chart data, loading flags, and error messages for analysis widgets.
 */
export function useAccountDetailChartData({
  accountId,
  hasAnyValuationSnapshots,
  initialAccountValuationTimeline,
}: {
  accountId: string;
  hasAnyValuationSnapshots: boolean;
  initialAccountValuationTimeline: readonly PortfolioAccountValuationTimelinePoint[];
}) {
  const [loadedChartDataResult, setLoadedChartDataResult] =
    useState<AccountValuationChartDataActionResult | null>(null);
  const [loadedInvestmentValueDataResult, setLoadedInvestmentValueDataResult] =
    useState<AccountInvestmentValueChartDataActionResult | null>(null);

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
        setLoadedChartDataResult(result);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [
    accountId,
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
        setLoadedInvestmentValueDataResult(result);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [accountId, hasAnyValuationSnapshots]);

  const chartDataResult = getAccountValuationChartDataResult(
    initialAccountValuationTimeline,
    loadedChartDataResult,
  );
  const chartData = getSuccessfulAccountChartData(chartDataResult);

  return {
    accountValuationTimeline: chartData?.accountValuationTimeline ?? [],
    accountValuationTimelineError:
      getAccountValuationTimelineError(chartDataResult),
    accountValuationTimelineLoading:
      hasAnyValuationSnapshots && chartDataResult === null,
    investmentValueTimeline: getInvestmentValueTimeline(
      loadedInvestmentValueDataResult,
    ),
    investmentValueTimelineError: getInvestmentValueTimelineError(
      loadedInvestmentValueDataResult,
    ),
    investmentValueTimelineLoading:
      hasAnyValuationSnapshots && loadedInvestmentValueDataResult === null,
  };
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
