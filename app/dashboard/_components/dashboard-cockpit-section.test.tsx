import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import {
  demoDashboardAllocationData,
  demoDashboardCockpitData,
  demoDashboardKpiData,
} from '@/app/demo/demo-dashboard-data';
import type { ProfileSummary } from '@/lib/auth/profile';
import { mockResizeObserver } from '@/tests/support/dom';
import type {
  DashboardAllocationServerData,
  DashboardCockpitServerData,
  DashboardCompactAllocationServerData,
  DashboardKpiServerData,
} from '../_services/dashboard-server-data';
import type * as DashboardCockpitSectionModule from './dashboard-cockpit-section';

const loadDashboardAllocationServerDataMock =
  jest.fn<(profileId: string) => Promise<DashboardAllocationServerData>>();
const loadDashboardCompactAllocationServerDataMock =
  jest.fn<
    (profileId: string) => Promise<DashboardCompactAllocationServerData>
  >();
const loadDashboardCockpitServerDataMock =
  jest.fn<(profile: ProfileSummary) => Promise<DashboardCockpitServerData>>();
const loadDashboardKpiServerDataMock =
  jest.fn<(profile: ProfileSummary) => Promise<DashboardKpiServerData>>();

jest.mock('../_services/dashboard-server-data', () => ({
  loadDashboardAllocationServerData: loadDashboardAllocationServerDataMock,
  loadDashboardCompactAllocationServerData:
    loadDashboardCompactAllocationServerDataMock,
  loadDashboardCockpitServerData: loadDashboardCockpitServerDataMock,
  loadDashboardKpiServerData: loadDashboardKpiServerDataMock,
}));

const { DashboardCockpitSection, DashboardCockpitView } = jest.requireActual<
  typeof DashboardCockpitSectionModule
>('./dashboard-cockpit-section');

jest.mock('./dashboard-deferred-sections-charts', () => ({
  DashboardMainWealthChart: () => <section>Graphique patrimoine</section>,
}));

describe('DashboardCockpitView', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  it('loads the cockpit allocation card through the compact allocation loader', async () => {
    mockResizeObserver();
    loadDashboardAllocationServerDataMock.mockResolvedValue(
      demoDashboardAllocationData,
    );
    loadDashboardCompactAllocationServerDataMock.mockResolvedValue(
      demoDashboardAllocationData,
    );
    loadDashboardCockpitServerDataMock.mockResolvedValue(
      demoDashboardCockpitData,
    );
    loadDashboardKpiServerDataMock.mockResolvedValue(demoDashboardKpiData);

    const profile: ProfileSummary = {
      displayName: null,
      id: 'profile-1',
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwards: [],
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    };

    render(
      await DashboardCockpitSection({
        currency: 'EUR',
        profile,
      }),
    );

    expect(loadDashboardCompactAllocationServerDataMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(loadDashboardAllocationServerDataMock).not.toHaveBeenCalled();
  });

  it('renders a coherent YTD summary, allocation and data-quality state', () => {
    mockResizeObserver();
    render(
      <DashboardCockpitView
        allocationData={demoDashboardAllocationData}
        currency="EUR"
        kpiData={demoDashboardKpiData}
        secondaryData={demoDashboardCockpitData}
      />,
    );

    expect(screen.getByText('Données au 12/07/2026')).toBeVisible();
    expect(screen.getByText('Performance YTD')).toBeVisible();
    expect(
      screen.getByRole('heading', {
        name: 'Ce qui a fait évoluer votre patrimoine',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Depuis le 1er janvier, distinguez les apports, les marchés, les revenus et les frais.',
      ),
    ).toBeVisible();
    expect(screen.getByText(/\+5,8\s%/u)).toBeVisible();
    expect(screen.getByText(/46\s700,00\s€/u)).toBeVisible();
    expect(screen.getByText(/30\s000,00\s€/u)).toBeVisible();
    expect(screen.getByText(/13\s500,00\s€/u)).toBeVisible();
    const allocationChart = screen.getByRole('img', {
      name: 'Répartition du patrimoine',
    });
    expect(allocationChart).toHaveAttribute('data-slot', 'chart');
    expect(allocationChart).toHaveClass('mx-auto');
    const allocationTotal = screen
      .getByText('Total réparti')
      .closest('[data-slot="allocation-total"]');
    expect(allocationTotal).toHaveClass('border-t', 'justify-between');
    expect(screen.getByText('Qualité des données')).toBeVisible();
    expect(
      screen.getByText('Performance YTD').closest('[data-slot="ytd-summary"]'),
    ).toHaveClass('bg-app-accent-muted/60');
  });

  it('keeps data-quality reasons hidden until the user asks for them', () => {
    render(
      <DashboardCockpitView
        allocationData={demoDashboardAllocationData}
        currency="EUR"
        kpiData={{
          ...demoDashboardKpiData,
          taxEstimateSummary: {
            ...demoDashboardKpiData.taxEstimateSummary!,
            accountEstimates: [
              {
                ...demoDashboardKpiData.taxEstimateSummary!
                  .accountEstimates[0]!,
                accountName: 'Assurance-vie exemple',
                missingInputs: ['missing_tax_profile'],
                status: 'partial',
              },
            ],
            hasPartialOrNonEstimableAccounts: true,
          },
        }}
        secondaryData={demoDashboardCockpitData}
      />,
    );

    expect(
      screen.queryByText('Certaines hypothèses fiscales restent à compléter.'),
    ).not.toBeInTheDocument();
    const explanationTrigger = screen.getByRole('button', {
      name: 'Pourquoi Fiscalité partielle ?',
    });
    fireEvent.click(explanationTrigger);
    expect(
      screen.getByText('Certaines hypothèses fiscales restent à compléter.'),
    ).toBeInTheDocument();
    const detailDrawer = screen.getByRole('dialog');
    const affectedAccount = within(detailDrawer).getByRole('listitem');
    expect(
      within(affectedAccount).getByText('Assurance-vie exemple'),
    ).toBeVisible();
    expect(
      within(affectedAccount).getByText(/foyer fiscal non renseigné/i),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Voir le détail fiscal' }),
    ).toHaveAttribute('href', '/dashboard?analysis=fiscalite#analyses');
  });

  it('explains which accounts exceed the 45-day valuation window', () => {
    render(
      <DashboardCockpitView
        allocationData={demoDashboardAllocationData}
        currency="EUR"
        kpiData={{
          ...demoDashboardKpiData,
          valuationFreshness: {
            observedAt: new Date('2026-08-29T12:00:00.000Z'),
            staleAccounts: [
              {
                accountId: 'demo-pea',
                accountName: 'PEA long terme',
                valuedAt: new Date('2026-06-30T00:00:00.000Z'),
              },
              {
                accountId: 'demo-cto',
                accountName: 'CTO secondaire',
                valuedAt: null,
              },
            ],
            thresholdDays: 45,
          },
        }}
        secondaryData={demoDashboardCockpitData}
      />,
    );

    const trigger = screen.getByRole('button', {
      name: 'Pourquoi Valorisations à actualiser ?',
    });
    fireEvent.click(trigger);

    expect(
      screen.getByText('2 comptes sans valorisation depuis plus de 45 jours.'),
    ).toBeInTheDocument();
    const detailDrawer = screen.getByRole('dialog');
    const staleAccountRows = within(detailDrawer).getAllByRole('listitem');
    expect(staleAccountRows).toHaveLength(2);
    expect(screen.getByText('PEA long terme')).toBeVisible();
    expect(screen.getByText('Il y a 60 jours')).toBeVisible();
    expect(
      screen.getByText('Dernière valorisation le 30/06/2026'),
    ).toBeVisible();
    expect(screen.getByText('CTO secondaire')).toBeVisible();
    expect(screen.getByText('Jamais valorisé')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Mettre à jour les valorisations' }),
    ).toHaveAttribute('href', '/accounts');
  });

  it('describes the YTD requirement as a recent valuation rather than year end', () => {
    render(
      <DashboardCockpitView
        allocationData={demoDashboardAllocationData}
        currency="EUR"
        kpiData={demoDashboardKpiData}
        secondaryData={{ ...demoDashboardCockpitData, ytdReconciliation: null }}
      />,
    );

    expect(
      screen.getByText(/valorisation récente sont nécessaires/i),
    ).toBeVisible();
    expect(screen.queryByText(/fin de l’année/i)).not.toBeInTheDocument();
  });
});
