import { beforeEach, describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { mockResizeObserver } from '@/tests/support/dom';

import DemoPage, { metadata } from './page';

jest.mock('@/app/dashboard/_services/dashboard-server-data', () => ({
  loadDashboardCockpitServerData: jest.fn(),
  loadDashboardCompactAllocationServerData: jest.fn(),
  loadDashboardKpiServerData: jest.fn(),
  loadDashboardSecondaryServerData: jest.fn(),
}));

jest.mock('@/components/auth/sign-in-link-button', () => ({
  SignInLinkButton: ({
    className,
    label = 'Connexion',
  }: {
    className?: string;
    label?: string;
  }) => (
    <a className={className} href="/login">
      {label}
    </a>
  ),
}));

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <nav>Patriviz</nav>,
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

  it('renders a read-only public demo with a signup CTA', async () => {
    render(await DemoPage());

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Explorez un patrimoine fictif.',
      }),
    ).toBeVisible();
    expect(screen.getByText('Démo avec données fictives')).toBeVisible();
    expect(
      screen
        .getByText('KPI démo')
        .compareDocumentPosition(
          screen.getByText('Passer du fictif à votre patrimoine'),
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getByText('Passer du fictif à votre patrimoine'),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Créer mon tableau de bord' }),
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByText(
        'Renseigner une première valorisation pour alimenter le tableau de bord.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: "Retour à l'accueil" }),
    ).toHaveAttribute('href', '/');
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
