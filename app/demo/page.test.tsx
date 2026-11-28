import { beforeEach, describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { mockResizeObserver } from '@/tests/support/dom';

import DemoPage, { metadata } from './page';

jest.mock('next/navigation', () => ({ usePathname: () => '/demo' }));
jest.mock('@/components/app/legal-acceptance-gate', () => ({
  LegalAcceptanceGate: () => null,
}));
jest.mock('@/components/auth/sign-out-button', () => ({
  SignOutButton: () => null,
}));

jest.mock('@/app/dashboard/_services/dashboard-server-data', () => ({
  loadDashboardCockpitServerData: jest.fn(),
  loadDashboardCompactAllocationServerData: jest.fn(),
  loadDashboardKpiServerData: jest.fn(),
  loadDashboardSecondaryServerData: jest.fn(),
}));

jest.mock('@/app/dashboard/_components/dashboard-kpi-section', () => ({
  DashboardKpiSectionView: () => <section>KPI démo</section>,
}));

jest.mock('@/app/dashboard/_components/dashboard-activity-section', () => ({
  DashboardActivitySectionView: () => <section>Activité démo</section>,
}));

jest.mock('@/app/dashboard/_components/dashboard-deferred-sections', () => ({
  DashboardInvestmentCapitalView: () => <section>Apports nets démo</section>,
  DashboardKpiDetailsView: () => <section>Détail indicateurs démo</section>,
  DashboardUnrealizedGainsView: () => <section>Plus-values démo</section>,
}));

jest.mock(
  '@/app/dashboard/_components/dashboard-deferred-sections-charts',
  () => ({
    DashboardAnnualPerformanceTable: () => (
      <section>Performance annuelle démo</section>
    ),
    DashboardMainWealthChart: () => (
      <section>Évolution du patrimoine démo</section>
    ),
  }),
);

jest.mock('@/app/dashboard/_components/dashboard-allocation-section', () => ({
  DashboardAllocationSectionView: () => <section>Allocation démo</section>,
}));

describe('DemoPage', () => {
  beforeEach(() => {
    mockResizeObserver();
  });

  it('declares public demo metadata', () => {
    expect(metadata.title).toBe('Démo tableau de bord patrimoine');
    expect(metadata.alternates?.canonical).toBe('/demo');
  });

  it('renders a read-only dashboard with navigation into fictional accounts', async () => {
    render(await DemoPage());

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Vue d’ensemble',
      }),
    ).toBeVisible();
    expect(screen.getAllByText(/Données fictives/u).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Comptes' })).toHaveAttribute(
      'href',
      '/demo/comptes',
    );
    expect(
      screen.queryByRole('link', { name: /Créer mon tableau de bord/u }),
    ).toBeNull();
    const sectionTexts = screen
      .getAllByText(
        /KPI démo|Évolution du patrimoine démo|Activité démo|Performance annuelle démo|Plus-values démo|Allocation démo|Apports nets démo|Détail indicateurs démo/u,
      )
      .map((node) => node.textContent);
    expect(sectionTexts).toEqual([
      'KPI démo',
      'Évolution du patrimoine démo',
      'Performance annuelle démo',
    ]);
  });

  it('shows only the analysis selected in the public demo', async () => {
    render(
      await DemoPage({
        searchParams: Promise.resolve({ analysis: 'allocation' }),
      }),
    );

    expect(screen.getByText('Allocation démo')).toBeVisible();
    expect(screen.queryByText('Performance annuelle démo')).toBeNull();
    expect(screen.queryByText('Activité démo')).toBeNull();
  });
});
