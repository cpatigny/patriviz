import { describe, expect, it } from '@jest/globals';

import {
  calculatePortfolioInvestmentValueTimelineFromAccountTimelines,
  createAccountWealthTimelineAggregatePoints,
  createDailyPeriodKey,
  deserializeAccountWealthTimelineAggregatePoints,
} from './portfolio-analytics-timeline-aggregate-service';

describe('portfolio analytics timeline aggregate service', () => {
  it('materializes account wealth timeline points with daily period keys', () => {
    const points = createAccountWealthTimelineAggregatePoints([
      {
        cashBalance: '50.00',
        positionValueTotal: '950.00',
        positions: [],
        totalValue: '1000.00',
        valuationCoverage: {
          isComplete: true,
          totalPositionsCount: 0,
          valuedPositionsCount: 0,
        },
        valuedAt: new Date('2026-06-01T12:30:00.000Z'),
      },
    ]);

    expect(points).toEqual([
      {
        periodKey: '2026-06-01',
        value: expect.objectContaining({
          totalValue: '1000.00',
          valuedAt: '2026-06-01T12:30:00.000Z',
        }),
      },
    ]);
  });

  it('deserializes materialized account wealth point dates', () => {
    const [point] = deserializeAccountWealthTimelineAggregatePoints([
      {
        cashBalance: '50.00',
        positionValueTotal: '950.00',
        positions: [],
        totalValue: '1000.00',
        valuationCoverage: {
          isComplete: true,
          totalPositionsCount: 0,
          valuedPositionsCount: 0,
        },
        valuedAt: '2026-06-01T12:30:00.000Z',
      },
    ]);

    expect(point?.valuedAt).toEqual(new Date('2026-06-01T12:30:00.000Z'));
  });

  it('uses stable period key formats', () => {
    expect(createDailyPeriodKey(new Date('2026-06-01T12:30:00.000Z'))).toBe(
      '2026-06-01',
    );
  });

  it('consolidates account investment timelines by carrying values forward', () => {
    const timeline =
      calculatePortfolioInvestmentValueTimelineFromAccountTimelines([
        {
          timeline: [
            {
              investedValue: '1200.00',
              totalValue: '1500.00',
              valuedAt: new Date('2026-03-01T00:00:00.000Z'),
            },
            {
              investedValue: '1000.00',
              totalValue: '1100.00',
              valuedAt: new Date('2026-01-01T00:00:00.000Z'),
            },
          ],
        },
        {
          timeline: [
            {
              investedValue: '500.00',
              totalValue: '700.00',
              valuedAt: new Date('2026-02-01T00:00:00.000Z'),
            },
          ],
        },
      ]);

    expect(timeline).toEqual([
      {
        investedValue: '1700.00',
        totalValue: '2200.00',
        valuedAt: new Date('2026-03-01T00:00:00.000Z'),
      },
      {
        investedValue: '1500.00',
        totalValue: '1800.00',
        valuedAt: new Date('2026-02-01T00:00:00.000Z'),
      },
      {
        investedValue: '1000.00',
        totalValue: '1100.00',
        valuedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
  });
});
