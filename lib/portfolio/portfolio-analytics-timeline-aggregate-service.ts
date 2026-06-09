/**
 * @fileoverview Pure helpers for materialized portfolio analytics timelines.
 */

import { downsamplePortfolioChartTimeline } from './portfolio-chart-timelines';
import type { PortfolioInvestmentValueTimelinePoint } from './portfolio-performance';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from './tax/shared/portfolio-tax-money';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioWealthValuationTimelinePoint,
} from '@/lib/types/portfolio';

export const PORTFOLIO_ANALYTICS_TIMELINE_DOWNSAMPLE_THRESHOLD = 80;

export type SerializedPortfolioAccountValuationTimelinePoint = Omit<
  PortfolioAccountValuationTimelinePoint,
  'valuedAt'
> & {
  valuedAt: string;
};

export type SerializedPortfolioWealthTimelinePoint = Omit<
  PortfolioWealthValuationTimelinePoint,
  'valuedAt'
> & {
  valuedAt: string;
};

export type SerializedPortfolioInvestmentValueTimelinePoint = Omit<
  PortfolioInvestmentValueTimelinePoint,
  'valuedAt'
> & {
  valuedAt: string;
};

export type PortfolioAnalyticsTimelinePoint<TValue> = {
  periodKey: string;
  value: TValue;
};

/**
 * Converts account valuation points into bounded daily materialized rows.
 *
 * @param timeline Newest-first account valuation timeline.
 * @returns Downsampled rows keyed by `YYYY-MM-DD`.
 */
export function createAccountWealthTimelineAggregatePoints(
  timeline: readonly PortfolioAccountValuationTimelinePoint[],
): PortfolioAnalyticsTimelinePoint<SerializedPortfolioAccountValuationTimelinePoint>[] {
  return downsamplePortfolioChartTimeline(timeline, {
    threshold: PORTFOLIO_ANALYTICS_TIMELINE_DOWNSAMPLE_THRESHOLD,
  }).map((point) => ({
    periodKey: createDailyPeriodKey(point.valuedAt),
    value: serializeAccountValuationTimelinePoint(point),
  }));
}

/**
 * Converts profile wealth points into bounded daily materialized rows.
 *
 * @param timeline Newest-first profile wealth timeline.
 * @returns Downsampled rows keyed by `YYYY-MM-DD`.
 */
export function createProfileWealthTimelineAggregatePoints(
  timeline: readonly PortfolioWealthValuationTimelinePoint[],
): PortfolioAnalyticsTimelinePoint<SerializedPortfolioWealthTimelinePoint>[] {
  return downsamplePortfolioChartTimeline(timeline, {
    threshold: PORTFOLIO_ANALYTICS_TIMELINE_DOWNSAMPLE_THRESHOLD,
  }).map((point) => ({
    periodKey: createDailyPeriodKey(point.valuedAt),
    value: serializeProfileWealthTimelinePoint(point),
  }));
}

/**
 * Converts investment-value points into bounded daily materialized rows.
 *
 * @param timeline Newest-first investment-value timeline.
 * @returns Downsampled rows keyed by `YYYY-MM-DD`.
 */
export function createInvestmentValueTimelineAggregatePoints(
  timeline: readonly PortfolioInvestmentValueTimelinePoint[],
): PortfolioAnalyticsTimelinePoint<SerializedPortfolioInvestmentValueTimelinePoint>[] {
  return downsamplePortfolioChartTimeline(timeline, {
    threshold: PORTFOLIO_ANALYTICS_TIMELINE_DOWNSAMPLE_THRESHOLD,
  }).map((point) => ({
    periodKey: createDailyPeriodKey(point.valuedAt),
    value: serializeInvestmentValueTimelinePoint(point),
  }));
}

/**
 * Restores materialized account valuation timeline rows to runtime points.
 *
 * @param points Serialized timeline values sorted by repository order.
 * @returns Account valuation timeline points with Date objects.
 */
export function deserializeAccountWealthTimelineAggregatePoints(
  points: readonly SerializedPortfolioAccountValuationTimelinePoint[],
): PortfolioAccountValuationTimelinePoint[] {
  return points.map((point) => ({
    ...point,
    valuedAt: new Date(point.valuedAt),
  }));
}

/**
 * Restores materialized profile wealth timeline rows to runtime points.
 *
 * @param points Serialized timeline values sorted by repository order.
 * @returns Profile wealth timeline points with Date objects.
 */
export function deserializeProfileWealthTimelineAggregatePoints(
  points: readonly SerializedPortfolioWealthTimelinePoint[],
): PortfolioWealthValuationTimelinePoint[] {
  return points.map((point) => ({
    ...point,
    valuedAt: new Date(point.valuedAt),
  }));
}

/**
 * Restores materialized investment-value timeline rows to runtime points.
 *
 * @param points Serialized timeline values sorted by repository order.
 * @returns Investment-value timeline points with Date objects.
 */
export function deserializeInvestmentValueTimelineAggregatePoints(
  points: readonly SerializedPortfolioInvestmentValueTimelinePoint[],
): PortfolioInvestmentValueTimelinePoint[] {
  return points.map((point) => ({
    ...point,
    valuedAt: new Date(point.valuedAt),
  }));
}

/**
 * Sums account investment timelines by their daily period key for a profile
 * materialized investment chart.
 *
 * @param accountTimelines Account investment timelines keyed by account id.
 * @returns Newest-first profile investment timeline.
 */
export function createProfileInvestmentValueTimelineFromAccountTimelines(
  accountTimelines: readonly {
    timeline: readonly PortfolioInvestmentValueTimelinePoint[];
  }[],
): PortfolioInvestmentValueTimelinePoint[] {
  const totalsByPeriodKey = new Map<
    string,
    {
      investedValueCents: number;
      totalValueCents: number;
      valuedAt: Date;
    }
  >();

  for (const accountTimeline of accountTimelines) {
    for (const point of accountTimeline.timeline) {
      const periodKey = createDailyPeriodKey(point.valuedAt);
      const existing = totalsByPeriodKey.get(periodKey) ?? {
        investedValueCents: 0,
        totalValueCents: 0,
        valuedAt: point.valuedAt,
      };

      existing.investedValueCents += moneyAmountToCents(point.investedValue);
      existing.totalValueCents += moneyAmountToCents(point.totalValue);
      totalsByPeriodKey.set(periodKey, existing);
    }
  }

  return Array.from(totalsByPeriodKey.entries())
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([, total]) => ({
      investedValue: centsToMoneyAmount(total.investedValueCents),
      totalValue: centsToMoneyAmount(total.totalValueCents),
      valuedAt: total.valuedAt,
    }));
}

/**
 * Builds the daily period key format used by materialized timelines.
 *
 * @param date Timeline point date.
 * @returns `YYYY-MM-DD` period key.
 */
export function createDailyPeriodKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function serializeAccountValuationTimelinePoint(
  point: PortfolioAccountValuationTimelinePoint,
): SerializedPortfolioAccountValuationTimelinePoint {
  return {
    ...point,
    valuedAt: point.valuedAt.toISOString(),
  };
}

function serializeProfileWealthTimelinePoint(
  point: PortfolioWealthValuationTimelinePoint,
): SerializedPortfolioWealthTimelinePoint {
  return {
    ...point,
    valuedAt: point.valuedAt.toISOString(),
  };
}

function serializeInvestmentValueTimelinePoint(
  point: PortfolioInvestmentValueTimelinePoint,
): SerializedPortfolioInvestmentValueTimelinePoint {
  return {
    ...point,
    valuedAt: point.valuedAt.toISOString(),
  };
}
