import { describe, expect, it } from '@jest/globals';

import {
  buildXirrCashFlowsFromPeriodForm,
  buildXirrCashFlowsFromSpecializedForm,
  calculatePublicModifiedDietz,
  calculatePublicTwr,
  calculatePublicXirrFromPeriodForm,
  calculatePublicXirrFromSpecializedForm,
  calculateValueAfterExternalFlow,
  parsePublicAmount,
  parsePublicDate,
} from './public-performance-calculators';

describe('public performance calculator adapters', () => {
  it('accepts French decimal separators for public amount fields', () => {
    expect(parsePublicAmount('1 234,56')).toBe(1234.56);
    expect(parsePublicAmount('1234.56')).toBe(1234.56);
    expect(parsePublicAmount('')).toBeNull();
    expect(parsePublicAmount('-1')).toBeNull();
  });

  it('parses only normalized ISO public date values', () => {
    expect(parsePublicDate('2026-01-31')?.toISOString()).toBe(
      '2026-01-31T00:00:00.000Z',
    );
    expect(parsePublicDate('31/01/2026')).toBeNull();
    expect(parsePublicDate('2026-02-31')).toBeNull();
  });

  it('calculates Modified Dietz from user-facing deposits and withdrawals', () => {
    const result = calculatePublicModifiedDietz({
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      endValue: 12350,
      flows: [
        {
          amount: 1000,
          date: new Date('2026-07-01T00:00:00.000Z'),
          kind: 'deposit',
        },
        {
          amount: 500,
          date: new Date('2026-10-01T00:00:00.000Z'),
          kind: 'withdrawal',
        },
      ],
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      startValue: 10000,
    });

    expect(result.status).toBe('complete');
    expect(result.gainLossAmount?.toFixed(2)).toBe('1850.00');
    expect(result.performanceRate).toBeCloseTo(0.17827, 5);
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

  it('returns explicit XIRR statuses for insufficient, one-sided, and ambiguous flows', () => {
    expect(
      calculatePublicXirrFromSpecializedForm([
        {
          amount: 1000,
          date: new Date('2026-01-01T00:00:00.000Z'),
          kind: 'investment',
        },
      ]).status,
    ).toBe('insufficient_cash_flows');

    expect(
      calculatePublicXirrFromSpecializedForm([
        {
          amount: 1000,
          date: new Date('2026-01-01T00:00:00.000Z'),
          kind: 'investment',
        },
        {
          amount: 500,
          date: new Date('2026-02-01T00:00:00.000Z'),
          kind: 'investment',
        },
      ]).status,
    ).toBe('no_sign_change');

    expect(
      calculatePublicXirrFromSpecializedForm([
        {
          amount: 1000,
          date: new Date('2026-01-01T00:00:00.000Z'),
          kind: 'investment',
        },
        {
          amount: 2500,
          date: new Date('2026-06-01T00:00:00.000Z'),
          kind: 'income',
        },
        {
          amount: 1700,
          date: new Date('2027-01-01T00:00:00.000Z'),
          kind: 'investment',
        },
        {
          amount: 500,
          date: new Date('2027-06-01T00:00:00.000Z'),
          kind: 'final_value',
        },
      ]).status,
    ).toBe('ambiguous_sign_changes');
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

  it('calculates public TWR from chronological valuation steps', () => {
    const result = calculatePublicTwr({
      initialValue: 1000,
      steps: [
        {
          endValue: 1800,
          flowAmount: 500,
          flowKind: 'contribution',
          startValue: 1000,
          valueBeforeFlow: 1100,
        },
        {
          endValue: 1912.5,
          flowAmount: 300,
          flowKind: 'withdrawal',
          startValue: 1800,
          valueBeforeFlow: 1720,
        },
      ],
    });

    expect(result.status).toBe('available');
    expect(result.periodReturns).toEqual([
      expect.closeTo(0.1, 8),
      expect.closeTo(0.125, 8),
      expect.closeTo(-0.0444444444, 8),
      expect.closeTo(0.3468309859, 8),
    ]);
    expect(result.value).toBeCloseTo(0.5926276408, 8);
  });

  it('derives after-flow values without asking users for signs', () => {
    expect(
      calculateValueAfterExternalFlow({
        amount: 500,
        kind: 'contribution',
        valueBeforeFlow: 1100,
      }),
    ).toBe(1600);
    expect(
      calculateValueAfterExternalFlow({
        amount: 300,
        kind: 'withdrawal',
        valueBeforeFlow: 1720,
      }),
    ).toBe(1420);
  });
});
