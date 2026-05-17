import { describe, expect, it } from '@jest/globals';

import { downsamplePortfolioChartTimeline } from './portfolio-chart-timelines';

describe('downsamplePortfolioChartTimeline', () => {
  it('keeps short timelines unchanged except for newest-first ordering', () => {
    const timeline = [
      createPoint('2024-01-01'),
      createPoint('2024-03-01'),
      createPoint('2024-02-01'),
    ];

    expect(
      downsamplePortfolioChartTimeline(timeline, { threshold: 10 }).map(
        getDayKey,
      ),
    ).toEqual(['2024-03-01', '2024-02-01', '2024-01-01']);
  });

  it('reduces old daily history to monthly points', () => {
    const timeline = createDailyTimeline('2020-01-01', 900);

    const result = downsamplePortfolioChartTimeline(timeline, {
      threshold: 100,
    });

    expect(result.length).toBeLessThan(timeline.length);
    expect(result.some((point) => getDayKey(point) === '2020-01-01')).toBe(
      false,
    );
    expect(result.some((point) => getDayKey(point) === '2020-01-31')).toBe(
      true,
    );
  });

  it('keeps all points from the last year relative to the latest point', () => {
    const timeline = createDailyTimeline('2020-01-01', 900);
    const latestPoint = timeline.at(-1)!;
    const cutoff = new Date(
      Date.UTC(
        latestPoint.valuedAt.getUTCFullYear() - 1,
        latestPoint.valuedAt.getUTCMonth(),
        latestPoint.valuedAt.getUTCDate(),
      ),
    );
    const recentPointCount = timeline.filter(
      (point) => point.valuedAt >= cutoff,
    ).length;

    const result = downsamplePortfolioChartTimeline(timeline, {
      threshold: 100,
    });

    expect(result.filter((point) => point.valuedAt >= cutoff)).toHaveLength(
      recentPointCount,
    );
  });

  it('always preserves the latest real point', () => {
    const timeline = createDailyTimeline('2020-01-01', 900);
    const latestDayKey = getDayKey(timeline.at(-1)!);

    expect(
      getDayKey(
        downsamplePortfolioChartTimeline(timeline, { threshold: 100 }).at(0)!,
      ),
    ).toBe(latestDayKey);
  });

  it('returns points sorted from newest to oldest', () => {
    const result = downsamplePortfolioChartTimeline(
      createDailyTimeline('2020-01-01', 900),
      { threshold: 100 },
    );

    expect(result.map(getDayKey)).toEqual(
      [...result]
        .sort((left, right) => {
          return right.valuedAt.getTime() - left.valuedAt.getTime();
        })
        .map(getDayKey),
    );
  });
});

function createDailyTimeline(startDayKey: string, days: number) {
  const startDate = new Date(`${startDayKey}T00:00:00.000Z`);

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(startDate);
    date.setUTCDate(startDate.getUTCDate() + index);

    return {
      totalValue: `${index}.00`,
      valuedAt: date,
    };
  });
}

function createPoint(dayKey: string) {
  return {
    totalValue: '100.00',
    valuedAt: new Date(`${dayKey}T00:00:00.000Z`),
  };
}

function getDayKey(point: { valuedAt: Date }) {
  return point.valuedAt.toISOString().slice(0, 10);
}
