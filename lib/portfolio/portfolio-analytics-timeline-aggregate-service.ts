/**
 * @fileoverview Pure helpers for materialized portfolio analytics timelines.
 */

import { downsamplePortfolioChartTimeline } from './portfolio-chart-timelines';
import type { PortfolioInvestmentValueTimelinePoint } from './portfolio-performance';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioWealthValuationTimelinePoint,
} from '@/lib/types/portfolio';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from './tax/shared/portfolio-tax-money';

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

export type PortfolioInvestmentValueAccountTimelineInput = {
  timeline: readonly PortfolioInvestmentValueTimelinePoint[];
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
 * Consolidates account-scoped investment timelines into one profile timeline
 * by carrying each account's latest known investment value forward by date.
 *
 * @param accounts Account materialized investment timelines.
 * @returns Profile investment timeline sorted newest first.
 */
export function calculatePortfolioInvestmentValueTimelineFromAccountTimelines(
  accounts: readonly PortfolioInvestmentValueAccountTimelineInput[],
): PortfolioInvestmentValueTimelinePoint[] {
  const accountTimelines = accounts.map((account) => ({
    pointsByDate: groupInvestmentTimelinePointsByDate(account.timeline),
  }));
  const dayKeys = getSortedInvestmentTimelineDayKeys(accountTimelines);
  const latestByAccountIndex = new Map<
    number,
    PortfolioInvestmentValueTimelinePoint
  >();
  const timeline: PortfolioInvestmentValueTimelinePoint[] = [];

  for (const dayKey of dayKeys) {
    for (const [accountIndex, account] of accountTimelines.entries()) {
      const point = account.pointsByDate.get(dayKey);

      if (!point) {
        continue;
      }

      latestByAccountIndex.set(accountIndex, point);
    }

    const latestPoints = [...latestByAccountIndex.values()];

    timeline.push({
      investedValue: centsToMoneyAmount(
        latestPoints.reduce(
          (total, point) => total + moneyAmountToCents(point.investedValue),
          0,
        ),
      ),
      totalValue: centsToMoneyAmount(
        latestPoints.reduce(
          (total, point) => total + moneyAmountToCents(point.totalValue),
          0,
        ),
      ),
      valuedAt: new Date(`${dayKey}T00:00:00.000Z`),
    });
  }

  return timeline.reverse();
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

function groupInvestmentTimelinePointsByDate(
  timeline: readonly PortfolioInvestmentValueTimelinePoint[],
) {
  return new Map(
    timeline.map((point) => [createDailyPeriodKey(point.valuedAt), point]),
  );
}

function getSortedInvestmentTimelineDayKeys(
  accounts: readonly {
    pointsByDate: ReadonlyMap<string, PortfolioInvestmentValueTimelinePoint>;
  }[],
) {
  return [
    ...new Set(accounts.flatMap((account) => [...account.pointsByDate.keys()])),
  ].sort();
}
