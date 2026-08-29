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
  it('renders compact movement and result cards by default', async () => {
    loadDashboardActivityServerDataMock.mockResolvedValue(
      createDashboardActivityData({ realizedGainLoss: null }),
    );

    const { container } = render(
      await DashboardActivitySection({ profile: createProfile() }),
    );

    expect(
      screen.getByText('Flux, revenus et résultats réalisés'),
    ).toBeInTheDocument();
    expect(screen.getByText('Revenus')).toBeInTheDocument();
    expect(screen.getByText('Frais')).toBeInTheDocument();
    expect(screen.getByText('Apports nets')).toBeInTheDocument();
    expect(screen.getByText('Résultat réalisé')).toBeInTheDocument();
    expect(
      screen.getByText(/ne constituent pas une somme comptable/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Depuis le début du suivi')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(1);
    expect(container.querySelector('[data-activity-ledger]')).not.toBeNull();
  });

  it('keeps detailed cards available when requested', () => {
    const { DashboardActivitySectionView } = jest.requireActual(
      './dashboard-activity-section',
    ) as typeof DashboardActivitySectionModule;

    const { container } = render(
      <DashboardActivitySectionView
        data={createDashboardActivityData({
          realizedGainLoss: null,
        })}
        presentation="cards"
      />,
    );

    expect(screen.getByText('Revenus et frais')).toBeInTheDocument();
    expect(screen.getByText('Apports nets')).toBeInTheDocument();
    expect(screen.queryByText('Résultat réalisé')).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('md:grid-cols-2');
    expect(container.firstElementChild).not.toHaveClass('md:grid-cols-3');
  });

  it('switches detailed cards to three columns when realized gain/loss is visible', () => {
    const { DashboardActivitySectionView } = jest.requireActual(
      './dashboard-activity-section',
    ) as typeof DashboardActivitySectionModule;

    render(
      <DashboardActivitySectionView
        data={createDashboardActivityData({
          realizedGainLoss: {
            amount: '0.00',
            directFeesTotal: '0.00',
            excludedCount: 0,
            removedCostBasisTotal: '100.00',
            salesProceedsTotal: '100.00',
            status: 'complete',
            transactionCount: 2,
          },
        })}
        presentation="cards"
      />,
    );

    expect(screen.getByText('Résultat réalisé')).toBeInTheDocument();
  });

  it('shows realized result in the compact card when available', async () => {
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

    render(await DashboardActivitySection({ profile: createProfile() }));

    expect(screen.getByText('Résultat réalisé')).toBeInTheDocument();
    expect(screen.getAllByText('0,00 €').length).toBeGreaterThan(0);
  });

  it('displays fees as a negative cash impact', () => {
    const { DashboardActivitySectionView } = jest.requireActual(
      './dashboard-activity-section',
    ) as typeof DashboardActivitySectionModule;

    render(
      <DashboardActivitySectionView
        data={createDashboardActivityData({
          incomeAndFees: {
            couponsTotal: '0.00',
            distributionsTotal: '0.00',
            dividendsTotal: '0.00',
            feesTotal: '18.25',
            incomeTotal: '0.00',
            otherIncomeTotal: '0.00',
          },
        })}
      />,
    );

    expect(screen.getByText('-18,25 €')).toBeInTheDocument();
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
