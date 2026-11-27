import { demoAccounts, getDemoAccount } from './demo-accounts';
import { demoDashboardAllocationData } from './demo-dashboard-data';

describe('fictional demo accounts', () => {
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
