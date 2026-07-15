import { describe, expect, it } from '@jest/globals';

import {
  buildXirrCashFlowsFromPeriodForm,
  buildXirrCashFlowsFromSpecializedForm,
  calculatePublicXirrFromPeriodForm,
  calculatePublicXirrFromSpecializedForm,
  parsePublicAmount,
} from './public-performance-calculators';

describe('public performance calculator adapters', () => {
  it('accepts French decimal separators for public amount fields', () => {
    expect(parsePublicAmount('1 234,56')).toBe(1234.56);
    expect(parsePublicAmount('1234.56')).toBe(1234.56);
    expect(parsePublicAmount('-1')).toBeNull();
  });

  it('converts the global period form to investor-perspective XIRR flows', () => {
    expect(
      buildXirrCashFlowsFromPeriodForm({
        endDate: new Date('2027-01-01T00:00:00.000Z'),
        endValue: 12400,
        flows: [
          {
            amount: 1000,
            date: new Date('2026-04-01T00:00:00.000Z'),
            kind: 'deposit',
          },
          {
            amount: 500,
            date: new Date('2026-09-01T00:00:00.000Z'),
            kind: 'withdrawal',
          },
        ],
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        startValue: 10000,
      }),
    ).toEqual([
      { amount: -10000, date: new Date('2026-01-01T00:00:00.000Z') },
      { amount: -1000, date: new Date('2026-04-01T00:00:00.000Z') },
      { amount: 500, date: new Date('2026-09-01T00:00:00.000Z') },
      { amount: 12400, date: new Date('2027-01-01T00:00:00.000Z') },
    ]);
  });

  it('keeps global and TRI-specific forms equivalent for the same economics', () => {
    const periodResult = calculatePublicXirrFromPeriodForm({
      endDate: new Date('2027-01-01T00:00:00.000Z'),
      endValue: 12400,
      flows: [
        {
          amount: 1000,
          date: new Date('2026-04-01T00:00:00.000Z'),
          kind: 'deposit',
        },
        {
          amount: 500,
          date: new Date('2026-09-01T00:00:00.000Z'),
          kind: 'withdrawal',
        },
      ],
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      startValue: 10000,
    });
    const specializedResult = calculatePublicXirrFromSpecializedForm([
      {
        amount: 10000,
        date: new Date('2026-01-01T00:00:00.000Z'),
        kind: 'investment',
      },
      {
        amount: 1000,
        date: new Date('2026-04-01T00:00:00.000Z'),
        kind: 'investment',
      },
      {
        amount: 500,
        date: new Date('2026-09-01T00:00:00.000Z'),
        kind: 'income',
      },
      {
        amount: 12400,
        date: new Date('2027-01-01T00:00:00.000Z'),
        kind: 'income',
      },
    ]);

    expect(periodResult.status).toBe('available');
    expect(specializedResult.status).toBe('available');
    expect(periodResult.value).toBeCloseTo(specializedResult.value ?? 0, 8);
  });

  it('converts TRI-specific public flows without asking for negative amounts', () => {
    expect(
      buildXirrCashFlowsFromSpecializedForm([
        {
          amount: 1000,
          date: new Date('2026-01-01T00:00:00.000Z'),
          kind: 'investment',
        },
        {
          amount: 1100,
          date: new Date('2027-01-01T00:00:00.000Z'),
          kind: 'income',
        },
      ]),
    ).toEqual([
      { amount: -1000, date: new Date('2026-01-01T00:00:00.000Z') },
      { amount: 1100, date: new Date('2027-01-01T00:00:00.000Z') },
    ]);
  });
});
