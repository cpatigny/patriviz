import { demoAccounts, getDemoAccount } from './demo-accounts';
import {
  demoDashboardKpiData,
  demoDashboardActivityData,
  demoDashboardCockpitData,
  demoDashboardAllocationData,
} from './demo-dashboard-data';

import { getDemoAccountDetailData } from './demo-account-detail-data';
describe('fictional demo accounts', () => {
  it('reconciles income, fees and year-end valuations', () => {
    const { incomeBreakdown, incomeAndFees } = demoDashboardActivityData;
    expect(
      incomeBreakdown.reduce((sum, row) => sum + Number(row.value), 0),
    ).toBe(Number(incomeAndFees.incomeTotal));
    const { annualPerformanceRows, ytdReconciliation: ytd } =
      demoDashboardCockpitData;
    expect(
      Number(ytd.income) + Number(ytd.marketEffect) - Number(ytd.fees),
    ).toBe(Number(annualPerformanceRows[0]!.gainLossAmount));
    for (const [i, row] of annualPerformanceRows.slice(1).entries()) {
      expect(annualPerformanceRows[i]?.startValuedAt).toBe(row.endValuedAt);
      expect(annualPerformanceRows[i]?.startValue).toBe(row.endValue);
    }
  });
  it('uses the same balances, positions and dated income across demo screens', () => {
    const allocation = demoDashboardAllocationData.assetTypeAllocation;
    expect(allocation.totalValue).toBe(331500);
    expect(allocation.families.length).toBeGreaterThan(5);
    for (const a of demoAccounts) {
      expect(a.positions.reduce((sum, p) => sum + p.value, 0)).toBe(a.value);
      expect(getDemoAccountDetailData(a.id)?.cashBalance).toBe(
        demoDashboardKpiData.cashBalanceBreakdown.find(
          (row) => row.accountId === a.id,
        )?.value ?? '0.00',
      );
    }
    expect(getDemoAccountDetailData('demo-cto')?.transactions[0]).toMatchObject(
      { kind: 'DIVIDEND', executedAt: new Date('2026-07-12T12:00:00.000Z') },
    );
  });
  it('matches the dashboard total and never resolves unknown accounts', () => {
    expect(demoAccounts).toHaveLength(6);
    expect(
      demoAccounts.reduce((total, account) => total + account.value, 0),
    ).toBe(331_500);
    expect(
      demoAccounts.reduce(
        (total, account) => total + account.value - account.invested,
        0,
      ),
    ).toBe(42_350);
    expect(getDemoAccount('demo-pea')?.positions.length).toBeGreaterThan(0);
    expect(getDemoAccount('demo-pea')?.transactions.length).toBeGreaterThan(0);
    expect(getDemoAccount('real-account-id')).toBeUndefined();
    expect(
      demoAccounts.map(({ id, name, value }) => ({ id, name, value })),
    ).toEqual(
      demoDashboardAllocationData.accountAllocation.rows.map((row) => ({
        id: row.id,
        name: row.label,
        value: row.totalValue,
      })),
    );
  });
});
