import { describe, expect, it } from '@jest/globals';

import {
  calculateModifiedDietzPerformance,
  calculateTwrFromFlowSteps,
  calculateValueAfterExternalFlow,
  calculateXirr,
} from './portfolio-period-performance';

describe('portfolio period performance', () => {
  it('calculates Modified Dietz with manually checked weighted flows', () => {
    const result = calculateModifiedDietzPerformance({
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      endValue: '12350.00',
      flows: [
        {
          amount: '1000.00',
          date: new Date('2026-07-01T00:00:00.000Z'),
          kind: 'contribution',
        },
        {
          amount: '500.00',
          date: new Date('2026-10-01T00:00:00.000Z'),
          kind: 'withdrawal',
        },
      ],
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      startValue: '10000.00',
    });

    expect(result.status).toBe('complete');
    expect(result.gainLossAmount?.toFixed(2)).toBe('1850.00');
    expect(result.weightedFlowAmount?.toFixed(6)).toBe('377.747253');
    expect(result.denominator?.toFixed(6)).toBe('10377.747253');
    expect(result.performanceRate).toBeCloseTo(0.17827, 5);
  });

  it('keeps first-day and last-day Modified Dietz weights explicit', () => {
    const result = calculateModifiedDietzPerformance({
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      endValue: '12000.00',
      flows: [
        {
          amount: '1000.00',
          date: new Date('2026-01-01T00:00:00.000Z'),
          kind: 'contribution',
        },
        {
          amount: '1000.00',
          date: new Date('2026-12-31T00:00:00.000Z'),
          kind: 'contribution',
        },
      ],
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      startValue: '10000.00',
    });

    expect(result.status).toBe('complete');
    expect(result.weightedFlowAmount?.toFixed(2)).toBe('1000.00');
    expect(result.performanceRate).toBe(0);
  });

  it('calculates annualized XIRR for a standard one-year investment', () => {
    const result = calculateXirr([
      { amount: -1000, date: new Date('2026-01-01T00:00:00.000Z') },
      { amount: 1100, date: new Date('2027-01-01T00:00:00.000Z') },
    ]);

    expect(result.status).toBe('available');
    expect(result.value).toBeCloseTo(0.1, 6);
    expect(result.periodDays).toBe(365);
  });

  it('marks XIRR with multiple sign changes as ambiguous', () => {
    const result = calculateXirr([
      { amount: -1000, date: new Date('2026-01-01T00:00:00.000Z') },
      { amount: 2500, date: new Date('2026-06-01T00:00:00.000Z') },
      { amount: -1700, date: new Date('2027-01-01T00:00:00.000Z') },
      { amount: 500, date: new Date('2027-06-01T00:00:00.000Z') },
    ]);

    expect(result).toEqual({
      periodDays: 516,
      status: 'ambiguous_sign_changes',
      value: null,
    });
  });

  it('chains TWR steps with after-flow values derived from external flows', () => {
    const result = calculateTwrFromFlowSteps({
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

  it('calculates deterministic after-flow values', () => {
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
