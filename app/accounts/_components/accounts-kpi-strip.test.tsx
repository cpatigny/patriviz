import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { demoDashboardKpiData } from '@/app/demo/demo-dashboard-data';
import type { DashboardKpiServerData } from '@/app/dashboard/_services/dashboard-server-data';
import type { ProfileSummary } from '@/lib/auth/profile';

const loadDashboardKpiServerDataMock =
  jest.fn<(profile: ProfileSummary) => Promise<DashboardKpiServerData>>();

const profile = {
  displayName: 'Ada Lovelace',
  id: 'profile-1',
  taxCapitalLossCarryforwardAmount: null,
  taxCapitalLossCarryforwardTaxYear: null,
  taxCapitalLossCarryforwards: [],
  taxHouseholdStatus: 'SINGLE',
  taxMarginalIncomeRate: 'RATE_30',
} satisfies ProfileSummary;

jest.mock('@/app/dashboard/_services/dashboard-server-data', () => ({
  loadDashboardKpiServerData: loadDashboardKpiServerDataMock,
}));

const partialDashboardKpiData = {
  ...demoDashboardKpiData,
  taxEstimateSummary: {
    ...demoDashboardKpiData.taxEstimateSummary,
    hasPartialOrNonEstimableAccounts: true,
  },
} satisfies DashboardKpiServerData;

describe('AccountsKpiStrip', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    loadDashboardKpiServerDataMock.mockResolvedValue(partialDashboardKpiData);
  });

  it('renders the dashboard KPI values in portfolio-summary order with a partial-estimate status', async () => {
    const { AccountsKpiStrip } = await import('./accounts-kpi-strip');

    render(await AccountsKpiStrip({ profile }));

    expect(screen.getByText('331 500,00 €')).toBeVisible();
    expect(screen.getByText('317 420,00 €')).toBeVisible();
    expect(screen.getByText('7 000,00 €')).toBeVisible();
    expect(screen.getByText('42 350,00 €')).toBeVisible();
    expect(screen.getByText('Estimation partielle')).toBeVisible();

    const labels = [
      screen.getByText('Patrimoine brut'),
      screen.getByText('Après fiscalité estimée'),
      screen.getByText('Liquidités d’investissement'),
      screen.getByText('Plus-value latente'),
    ];
    expect(
      labels.every(
        (label, index) =>
          index === 0 ||
          Boolean(
            labels[index - 1]!.compareDocumentPosition(label) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
      ),
    ).toBe(true);
    expect(loadDashboardKpiServerDataMock).toHaveBeenCalledTimes(1);
    expect(loadDashboardKpiServerDataMock).toHaveBeenCalledWith(profile);
  });

  it('uses the dashboard empty-value display when the loader has no valuations', async () => {
    loadDashboardKpiServerDataMock.mockResolvedValue({
      ...partialDashboardKpiData,
      currentWealth: null,
      unrealizedGainLoss: null,
    });
    const { AccountsKpiStrip } = await import('./accounts-kpi-strip');

    render(await AccountsKpiStrip({ profile }));

    expect(
      screen.getAllByRole('img', { name: 'Valeur à renseigner' }),
    ).toHaveLength(4);
  });
});
