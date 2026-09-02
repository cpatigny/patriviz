import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import type React from 'react';
import type * as DashboardKpiSectionModule from './_components/dashboard-kpi-section';

import { demoDashboardKpiData } from '@/app/demo/demo-dashboard-data';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const countPrismaPortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<number>>();
const countPrismaActivePortfolioPositionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<number>>();
const countPrismaPortfolioTransactionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<number>>();
const countPrismaActivePortfolioValuationSnapshotsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<number>>();
const loadDashboardCockpitServerDataMock = jest.fn<() => Promise<unknown>>();
const mockDashboardKpiSection = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>KPI section</section>,
);
const mockDashboardActivitySection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Activity section</section>);
const mockDashboardMainWealthChartSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Main wealth chart section</section>);
const mockDashboardAnnualPerformanceSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Annual performance section</section>);
const mockDashboardUnrealizedGainsSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Unrealized gains section</section>);
const mockDashboardInvestmentCapitalSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Investment capital section</section>);
const mockDashboardKpiDetailsSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>KPI details section</section>);
const mockDashboardAllocationSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Allocation section</section>);
const mockDashboardCockpitSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Cockpit section</section>);

jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
}));

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <main className={className}>{children}</main>,
}));

jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => (
    <section>{children}</section>
  ),
}));

jest.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <span data-testid="skeleton" />,
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: getAuthenticatedAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  countPrismaPortfolioAccountsByProfileId:
    countPrismaPortfolioAccountsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  countPrismaActivePortfolioPositionsByProfileId:
    countPrismaActivePortfolioPositionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  countPrismaPortfolioTransactionsByProfileId:
    countPrismaPortfolioTransactionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  countPrismaActivePortfolioValuationSnapshotsByProfileId:
    countPrismaActivePortfolioValuationSnapshotsByProfileIdMock,
}));

jest.mock('./_services/dashboard-server-data', () => ({
  loadDashboardCockpitServerData: loadDashboardCockpitServerDataMock,
  loadDashboardKpiServerData: jest.fn(),
}));

jest.mock('./_components/dashboard-kpi-section', () => ({
  ...jest.requireActual<typeof DashboardKpiSectionModule>(
    './_components/dashboard-kpi-section',
  ),
  DashboardKpiSection: mockDashboardKpiSection,
}));

jest.mock('./_components/dashboard-activity-section', () => ({
  DashboardActivitySection: mockDashboardActivitySection,
}));

jest.mock('./_components/dashboard-deferred-sections', () => ({
  DashboardAnnualPerformanceSection: mockDashboardAnnualPerformanceSection,
  DashboardInvestmentCapitalSection: mockDashboardInvestmentCapitalSection,
  DashboardKpiDetailsSection: mockDashboardKpiDetailsSection,
  DashboardMainWealthChartSection: mockDashboardMainWealthChartSection,
  DashboardUnrealizedGainsSection: mockDashboardUnrealizedGainsSection,
}));

jest.mock('./_components/dashboard-allocation-section', () => ({
  DashboardAllocationSection: mockDashboardAllocationSection,
}));

jest.mock('./_components/dashboard-cockpit-section', () => ({
  DashboardCockpitSection: mockDashboardCockpitSection,
}));

jest.mock('./_components/dashboard-onboarding-section', () => ({
  DashboardOnboardingSection: () => <section>Onboarding section</section>,
  DashboardSetupChecklistSection: ({
    setupStatus,
  }: {
    setupStatus: unknown;
  }) => <section>Setup checklist {JSON.stringify(setupStatus)}</section>,
}));

describe('DashboardPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthenticatedAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    getCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
    });
    countPrismaPortfolioAccountsByProfileIdMock.mockResolvedValue(1);
    countPrismaActivePortfolioPositionsByProfileIdMock.mockResolvedValue(1);
    countPrismaPortfolioTransactionsByProfileIdMock.mockResolvedValue(1);
    countPrismaActivePortfolioValuationSnapshotsByProfileIdMock.mockResolvedValue(
      1,
    );
    loadDashboardCockpitServerDataMock.mockResolvedValue({
      annualPerformanceRows: [],
    });
  });

  it('renders the dashboard shell before section data resolves', async () => {
    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(screen.getByRole('main')).toHaveClass('dashboard-cockpit');
    expect(
      screen.getByRole('heading', { name: 'Vue d’ensemble' }),
    ).toBeVisible();
    const sectionTexts = screen
      .getAllByText(
        /Cockpit section|Activity section|Annual performance section|Unrealized gains section|Allocation section|Investment capital section|KPI details section/u,
      )
      .map((node) => node.textContent);
    expect(sectionTexts).toEqual([
      'Cockpit section',
      'Annual performance section',
    ]);
    expect(screen.queryByText(/cette année/u)).not.toBeInTheDocument();
  });

  it('keeps the shared four-value KPI strip on the dashboard without accounts-only status copy', async () => {
    const { DashboardKpiSectionView } =
      await import('./_components/dashboard-kpi-section');

    render(
      <DashboardKpiSectionView
        data={demoDashboardKpiData}
        showDetails={false}
      />,
    );

    expect(screen.getByText('Patrimoine brut')).toBeVisible();
    expect(screen.getByText('331 500,00 €')).toBeVisible();
    expect(screen.getByText('Après fiscalité estimée')).toBeVisible();
    expect(screen.getByText('317 420,00 €')).toBeVisible();
    expect(screen.getByText('Liquidités d’investissement')).toBeVisible();
    expect(screen.getByText('7 000,00 €')).toBeVisible();
    expect(screen.getByText('Plus-value latente')).toBeVisible();
    expect(screen.getByText('42 350,00 €')).toBeVisible();
    expect(screen.queryByText('Estimation complète')).not.toBeInTheDocument();
  });

  it('stacks KPIs on phones, uses two columns on tablets, and four on wide screens', async () => {
    const { DashboardKpiSectionView } =
      await import('./_components/dashboard-kpi-section');

    render(
      <DashboardKpiSectionView
        data={demoDashboardKpiData}
        showDetails={false}
      />,
    );

    const kpiStrip = screen.getByText('Patrimoine brut').closest('section');

    expect(kpiStrip).toHaveClass(
      'grid-cols-1',
      'sm:grid-cols-2',
      'xl:grid-cols-4',
    );
  });

  it('passes profile scope to streamed dashboard sections', async () => {
    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    const sharedSecondaryDataPromise =
      loadDashboardCockpitServerDataMock.mock.results[0]?.value;
    expect(loadDashboardCockpitServerDataMock).toHaveBeenCalledTimes(1);
    expect(mockDashboardCockpitSection.mock.calls[0]?.[0]).toEqual({
      currency: 'EUR',
      profile: { id: 'profile-1' },
      secondaryDataPromise: sharedSecondaryDataPromise,
    });
    expect(mockDashboardAnnualPerformanceSection.mock.calls[0]?.[0]).toEqual({
      currency: 'EUR',
      profile: { id: 'profile-1' },
      secondaryDataPromise: sharedSecondaryDataPromise,
    });
    expect(mockDashboardActivitySection).not.toHaveBeenCalled();
    expect(mockDashboardUnrealizedGainsSection).not.toHaveBeenCalled();
    expect(mockDashboardInvestmentCapitalSection).not.toHaveBeenCalled();
    expect(mockDashboardAllocationSection).not.toHaveBeenCalled();
    expect(mockDashboardKpiDetailsSection).not.toHaveBeenCalled();
  });

  it('shows onboarding instead of empty dashboard sections without accounts', async () => {
    countPrismaPortfolioAccountsByProfileIdMock.mockResolvedValue(0);

    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(screen.getByText('Onboarding section')).toBeVisible();
    expect(screen.queryByText('Cockpit section')).not.toBeInTheDocument();
  });

  it('keeps a setup checklist visible until the first operation and valuation exist', async () => {
    countPrismaPortfolioAccountsByProfileIdMock.mockResolvedValue(1);
    countPrismaActivePortfolioPositionsByProfileIdMock.mockResolvedValue(1);
    countPrismaPortfolioTransactionsByProfileIdMock.mockResolvedValue(0);
    countPrismaActivePortfolioValuationSnapshotsByProfileIdMock.mockResolvedValue(
      0,
    );

    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(
      screen.getByText(
        'Setup checklist {"hasAccount":true,"hasOperation":false,"hasPosition":true,"hasValuation":false}',
      ),
    ).toBeVisible();
    expect(screen.getByText('Cockpit section')).toBeVisible();
  });

  it('renders only the analysis selected in the dashboard query', async () => {
    const { default: DashboardPage } = await import('./page');

    render(
      await DashboardPage({
        searchParams: Promise.resolve({ analysis: 'allocation' }),
      }),
    );

    expect(screen.getByText('Allocation section')).toBeVisible();
    expect(screen.queryByText('Annual performance section')).toBeNull();
    expect(screen.queryByText('Activity section')).toBeNull();
    expect(screen.queryByText('Unrealized gains section')).toBeNull();
    expect(screen.queryByText('Investment capital section')).toBeNull();
    expect(screen.queryByText('KPI details section')).toBeNull();
  });

  it('keeps the cockpit rendered while a delayed selected analysis shows its local skeleton', async () => {
    mockDashboardAllocationSection.mockImplementation(() => {
      throw new Promise<never>(() => undefined);
    });
    const { default: DashboardPage } = await import('./page');

    render(
      await DashboardPage({
        searchParams: Promise.resolve({ analysis: 'allocation' }),
      }),
    );

    const allocationRegion = screen.getByRole('region', {
      name: 'Allocation',
    });

    expect(screen.getByText('Cockpit section')).toBeVisible();
    expect(
      within(allocationRegion).getAllByTestId('skeleton').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Allocation section')).not.toBeInTheDocument();
  });

  it('keeps the full cockpit silhouette while its streamed data resolves', async () => {
    mockDashboardCockpitSection.mockImplementation(() => {
      throw new Promise<never>(() => undefined);
    });
    const { default: DashboardPage } = await import('./page');

    const { container } = render(await DashboardPage());

    expect(
      container.querySelector('[data-slot="dashboard-loading-kpis"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="dashboard-loading-primary-row"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="dashboard-loading-insight-row"]'),
    ).not.toBeNull();
  });
});
