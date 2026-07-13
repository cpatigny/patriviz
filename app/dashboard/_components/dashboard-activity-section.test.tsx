import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import type { ProfileSummary } from '@/lib/auth/profile';
import type { DashboardActivityServerData } from '../_services/dashboard-server-data';
import type * as DashboardActivitySectionModule from './dashboard-activity-section';

const loadDashboardActivityServerDataMock = jest.fn();

jest.mock('../_services/dashboard-server-data', () => ({
  loadDashboardActivityServerData: loadDashboardActivityServerDataMock,
}));

const { DashboardActivitySection } = jest.requireActual(
  './dashboard-activity-section',
) as typeof DashboardActivitySectionModule;

describe('DashboardActivitySection', () => {
  it('keeps two activity cards full-width when no realized gain/loss exists', async () => {
    loadDashboardActivityServerDataMock.mockResolvedValue(
      createDashboardActivityData({ realizedGainLoss: null }),
    );

    const { container } = render(
      await DashboardActivitySection({ profile: createProfile() }),
    );

    expect(screen.getByText('Revenus et frais')).toBeInTheDocument();
    expect(screen.getByText('Apports nets')).toBeInTheDocument();
    expect(screen.queryByText('Plus-values réalisées')).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('lg:grid-cols-2');
    expect(container.firstElementChild).not.toHaveClass('lg:grid-cols-3');
  });

  it('switches to three columns when realized gain/loss is visible', async () => {
    loadDashboardActivityServerDataMock.mockResolvedValue(
      createDashboardActivityData({
        realizedGainLoss: {
          amount: '0.00',
          directFeesTotal: '0.00',
          excludedCount: 0,
          removedCostBasisTotal: '100.00',
          salesProceedsTotal: '100.00',
          status: 'complete',
          transactionCount: 2,
        },
      }),
    );

    const { container } = render(
      await DashboardActivitySection({ profile: createProfile() }),
    );

    expect(screen.getByText('Plus-values réalisées')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('lg:grid-cols-3');
    expect(container.firstElementChild).not.toHaveClass('lg:grid-cols-2');
  });
});

function createDashboardActivityData(
  values: Partial<DashboardActivityServerData> = {},
): DashboardActivityServerData {
  return {
    incomeAndFees: {
      couponsTotal: '0.00',
      distributionsTotal: '0.00',
      dividendsTotal: '0.00',
      feesTotal: '0.00',
      incomeTotal: '0.00',
      otherIncomeTotal: '0.00',
    },
    incomeBreakdown: [],
    netCashContributionBreakdown: [],
    netCashContributions: '0.00',
    realizedGainLoss: null,
    realizedGainLossBreakdown: [],
    ...values,
  };
}

function createProfile(): ProfileSummary {
  return {
    displayName: null,
    id: 'profile-1',
    taxCapitalLossCarryforwardAmount: null,
    taxCapitalLossCarryforwards: [],
    taxCapitalLossCarryforwardTaxYear: null,
    taxHouseholdStatus: null,
    taxMarginalIncomeRate: null,
  };
}
