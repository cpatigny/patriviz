/**
 * @fileoverview Server-side shaping helpers for long portfolio chart
 * timelines.
 */

export const PORTFOLIO_CHART_DOWNSAMPLING_THRESHOLD = 400;

/**
 * Minimal timeline point shape supported by chart downsampling.
 */
export type PortfolioChartTimelinePoint = {
  valuedAt: Date;
};

/**
 * Reduces long chart timelines while preserving all recent one-year points and
 * the latest real value. Financial calculations must run before this helper so
 * they still use the full-resolution timeline.
 *
 * @param timeline Timeline points sorted in any order.
 * @param options Optional threshold and recent-period length.
 * @returns Timeline sorted newest first, downsampled only when over threshold.
 */
export function downsamplePortfolioChartTimeline<
  TPoint extends PortfolioChartTimelinePoint,
>(
  timeline: readonly TPoint[],
  options: {
    recentMonthsToKeep?: number;
    threshold?: number;
  } = {},
): TPoint[] {
  const threshold = options.threshold ?? PORTFOLIO_CHART_DOWNSAMPLING_THRESHOLD;

  if (timeline.length <= threshold) {
    return [...timeline].sort(compareTimelinePointsDescending);
  }

  const sortedAscending = [...timeline].sort(compareTimelinePointsAscending);
  const latestPoint = sortedAscending.at(-1);

  if (!latestPoint) {
    return [];
  }

  const recentMonthsToKeep = options.recentMonthsToKeep ?? 12;
  const recentCutoff = createUtcMonthOffsetDate(
    latestPoint.valuedAt,
    -recentMonthsToKeep,
  );
  const selectedPointsByDay = new Map<string, TPoint>();
  const olderMonthlyPointsByMonth = new Map<string, TPoint>();

  for (const point of sortedAscending) {
    if (point.valuedAt >= recentCutoff) {
      selectedPointsByDay.set(getUtcDayKey(point.valuedAt), point);
      continue;
    }

    olderMonthlyPointsByMonth.set(getUtcMonthKey(point.valuedAt), point);
  }

  for (const point of olderMonthlyPointsByMonth.values()) {
    selectedPointsByDay.set(getUtcDayKey(point.valuedAt), point);
  }

  selectedPointsByDay.set(getUtcDayKey(latestPoint.valuedAt), latestPoint);

  return [...selectedPointsByDay.values()].sort(
    compareTimelinePointsDescending,
  );
}

function compareTimelinePointsAscending(
  left: PortfolioChartTimelinePoint,
  right: PortfolioChartTimelinePoint,
) {
  return left.valuedAt.getTime() - right.valuedAt.getTime();
}

function compareTimelinePointsDescending(
  left: PortfolioChartTimelinePoint,
  right: PortfolioChartTimelinePoint,
) {
  return right.valuedAt.getTime() - left.valuedAt.getTime();
}

function createUtcMonthOffsetDate(date: Date, monthOffset: number) {
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + monthOffset,
      date.getUTCDate(),
    ),
  );
}

function getUtcDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getUtcMonthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}
