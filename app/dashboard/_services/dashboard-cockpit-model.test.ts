import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';

import {
  DASHBOARD_VALUATION_FRESHNESS_DAYS,
  createDashboardValuationFreshness,
  createDashboardYtdReconciliation,
} from './dashboard-cockpit-model';

describe('createDashboardYtdReconciliation', () => {
  it('reconciles current-year variation without including prior-year income', () => {
    const result = createDashboardYtdReconciliation({
      annualPerformanceRows: [
        {
          endValue: '12000.00',
          gainLossAmount: '1500.00',
          netCashContributionsAmount: '500.00',
          performanceRate: 0.15,
          startValue: '10000.00',
          status: 'complete',
          year: 2026,
        },
      ],
      now: new Date('2026-08-29T12:00:00.000Z'),
      transactions: [
        {
          amount: '200.00',
          assetType: 'ETF',
          executedAt: new Date('2026-04-01T00:00:00.000Z'),
          feeAmount: '0.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
        },
        {
          amount: '0.00',
          assetType: 'ETF',
          executedAt: new Date('2026-05-01T00:00:00.000Z'),
          feeAmount: '50.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.fee,
        },
        {
          amount: '900.00',
          assetType: 'ETF',
          executedAt: new Date('2025-12-31T00:00:00.000Z'),
          feeAmount: '0.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
        },
      ],
    });

    expect(result).toEqual({
      endValue: '12000.00',
      fees: '50.00',
      income: '200.00',
      marketEffect: '1350.00',
      netCashContributions: '500.00',
      performanceRate: 0.15,
      startValue: '10000.00',
      status: 'complete',
      variation: '2000.00',
      year: 2026,
    });
  });

  it('returns an explicit unavailable state when the current year has no row', () => {
    expect(
      createDashboardYtdReconciliation({
        annualPerformanceRows: [],
        now: new Date('2026-08-29T12:00:00.000Z'),
        transactions: [],
      }),
    ).toEqual(null);
  });
});

describe('createDashboardValuationFreshness', () => {
  const now = new Date('2026-08-29T12:00:00.000Z');

  it('keeps monthly valuation habits fresh with a 45-day threshold', () => {
    expect(DASHBOARD_VALUATION_FRESHNESS_DAYS).toBe(45);
    expect(
      createDashboardValuationFreshness({
        accounts: [
          {
            accountId: 'pea',
            accountName: 'PEA long terme',
            hasValuablePositions: true,
            valuedAt: new Date('2026-07-15T12:00:00.000Z'),
          },
        ],
        now,
      }),
    ).toEqual({ observedAt: now, staleAccounts: [], thresholdDays: 45 });
  });

  it('lists only invested accounts older than 45 days or never valued', () => {
    expect(
      createDashboardValuationFreshness({
        accounts: [
          {
            accountId: 'pea',
            accountName: 'PEA long terme',
            hasValuablePositions: true,
            valuedAt: new Date('2026-07-14T11:59:59.999Z'),
          },
          {
            accountId: 'cto',
            accountName: 'CTO',
            hasValuablePositions: true,
            valuedAt: null,
          },
          {
            accountId: 'cash',
            accountName: 'Liquidités',
            hasValuablePositions: false,
            valuedAt: null,
          },
        ],
        now,
      }),
    ).toEqual({
      observedAt: now,
      staleAccounts: [
        {
          accountId: 'pea',
          accountName: 'PEA long terme',
          valuedAt: new Date('2026-07-14T11:59:59.999Z'),
        },
        { accountId: 'cto', accountName: 'CTO', valuedAt: null },
      ],
      thresholdDays: 45,
    });
  });
});
