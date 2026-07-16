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

  it('matches an independently documented Modified Dietz reference case', () => {
    const result = calculateModifiedDietzPerformance({
      endDate: new Date('2026-01-11T00:00:00.000Z'),
      endValue: '1190.00',
      flows: [
        {
          amount: '100.00',
          date: new Date('2026-01-06T00:00:00.000Z'),
          kind: 'contribution',
        },
      ],
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      startValue: '1000.00',
    });

    // Manual reference:
    // 10-day period, contribution on day 5 has weight 5 / 10 = 0.5.
    // Gain excluding flow = 1190 - 1000 - 100 = 90.
    // Denominator = 1000 + 100 * 0.5 = 1050.
    // Period performance = 90 / 1050 = 0.0857142857.
    expect(result.status).toBe('complete');
    expect(result.gainLossAmount?.toFixed(2)).toBe('90.00');
    expect(result.weightedFlowAmount?.toFixed(2)).toBe('50.00');
    expect(result.denominator?.toFixed(2)).toBe('1050.00');
    expect(result.performanceRate).toBeCloseTo(0.0857142857, 10);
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

  it('matches an independently documented two-year XIRR reference case', () => {
    const result = calculateXirr([
      { amount: -1000, date: new Date('2026-01-01T00:00:00.000Z') },
      { amount: 1210, date: new Date('2028-01-01T00:00:00.000Z') },
    ]);

    // Manual reference:
    // 2026-01-01 to 2028-01-01 is 730 days, exactly 2 years using 365-day XIRR.
    // 1000 * (1 + r)^2 = 1210, so r = sqrt(1.21) - 1 = 0.10.
    expect(result.status).toBe('available');
    expect(result.periodDays).toBe(730);
    expect(result.value).toBeCloseTo(0.1, 7);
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

  it('uses explicit after-flow valuation overrides in a documented TWR case', () => {
    const result = calculateTwrFromFlowSteps({
      initialValue: 1000,
      steps: [
        {
          endValue: 1749,
          flowAmount: 500,
          flowKind: 'contribution',
          startValue: 1000,
          valueAfterFlow: 1590,
          valueBeforeFlow: 1100,
        },
      ],
    });

    // Manual reference:
    // Before the flow: 1100 / 1000 - 1 = 10%.
    // A 500 contribution would normally make 1600, but the user explicitly
    // values the portfolio at 1590 after fees/rounding/simultaneous movements.
    // After the flow: 1749 / 1590 - 1 = 10%.
    // Chained TWR = 1.10 * 1.10 - 1 = 21%.
    expect(result.status).toBe('available');
    expect(result.periodReturns).toEqual([
      expect.closeTo(0.1, 8),
      expect.closeTo(0.1, 8),
    ]);
    expect(result.value).toBeCloseTo(0.21, 10);
  });

  it('rejects TWR steps that do not continue from the previous end value', () => {
    const result = calculateTwrFromFlowSteps({
      initialValue: 1000,
      steps: [
        {
          endValue: 1200,
          flowAmount: 100,
          flowKind: 'contribution',
          startValue: 1000,
          valueBeforeFlow: 1100,
        },
        {
          endValue: 1300,
          flowAmount: 100,
          flowKind: 'contribution',
          startValue: 1190,
          valueBeforeFlow: 1250,
        },
      ],
    });

    expect(result.status).toBe('invalid_flow_value');
    expect(result.value).toBeNull();
  });

  it('rejects TWR withdrawals that make the after-flow value non-positive', () => {
    const result = calculateTwrFromFlowSteps({
      initialValue: 1000,
      steps: [
        {
          endValue: 100,
          flowAmount: 1200,
          flowKind: 'withdrawal',
          startValue: 1000,
          valueBeforeFlow: 1100,
        },
      ],
    });

    expect(result.status).toBe('invalid_flow_value');
    expect(result.periodReturns).toEqual([expect.closeTo(0.1, 8)]);
    expect(result.value).toBeNull();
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
