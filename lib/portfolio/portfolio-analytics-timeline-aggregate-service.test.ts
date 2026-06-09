import { describe, expect, it } from '@jest/globals';

import {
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
});
