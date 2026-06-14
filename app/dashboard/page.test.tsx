import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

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
const loadDashboardSecondaryServerDataMock = jest.fn<
  () => Promise<{
    annualPerformanceRows: Array<{
      gainLossAmount: string | null;
      year: number;
    }>;
  }>
>();
const mockDashboardKpiSection = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>KPI section</section>,
);
const mockDashboardActivitySection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Activity section</section>);
const mockDashboardDeferredSections = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Deferred sections</section>);
const mockDashboardAllocationSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Allocation section</section>);

jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
}));

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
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
  loadDashboardSecondaryServerData: loadDashboardSecondaryServerDataMock,
}));

jest.mock('./_components/dashboard-kpi-section', () => ({
  DashboardKpiSection: mockDashboardKpiSection,
}));

jest.mock('./_components/dashboard-activity-section', () => ({
  DashboardActivitySection: mockDashboardActivitySection,
}));

jest.mock('./_components/dashboard-deferred-sections', () => ({
  DashboardDeferredSections: mockDashboardDeferredSections,
  DashboardDeferredSectionsLoading: () => <section>Deferred loading</section>,
}));

jest.mock('./_components/dashboard-allocation-section', () => ({
  DashboardAllocationSection: mockDashboardAllocationSection,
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
    loadDashboardSecondaryServerDataMock.mockResolvedValue({
      annualPerformanceRows: [
        {
          gainLossAmount: '44000.00',
          year: new Date().getUTCFullYear(),
        },
      ],
    });
  });

  it('renders the dashboard shell before section data resolves', async () => {
    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(
      screen.getByRole('heading', { name: 'Votre patrimoine' }),
    ).toBeVisible();
    expect(screen.getByText('KPI section')).toBeVisible();
    expect(screen.getByText('Activity section')).toBeVisible();
    expect(screen.getByText('Deferred sections')).toBeVisible();
    expect(screen.getByText('Allocation section')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Gérer mes comptes' }),
    ).toHaveAttribute('href', '/accounts');
    const yearPerformanceBadge = await screen.findByText('+44 k € cette année');
    expect(yearPerformanceBadge).toBeVisible();
    expect(yearPerformanceBadge).toHaveClass('w-fit', 'self-start');
  });

  it('passes profile scope to streamed dashboard sections', async () => {
    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(mockDashboardKpiSection.mock.calls[0]?.[0]).toEqual({
      profile: { id: 'profile-1' },
    });
    expect(mockDashboardActivitySection.mock.calls[0]?.[0]).toEqual({
      profile: { id: 'profile-1' },
    });
    expect(mockDashboardDeferredSections.mock.calls[0]?.[0]).toEqual({
      currency: 'EUR',
      profile: { id: 'profile-1' },
    });
    expect(mockDashboardAllocationSection.mock.calls[0]?.[0]).toEqual({
      profileId: 'profile-1',
    });
  });

  it('shows onboarding instead of empty dashboard sections without accounts', async () => {
    countPrismaPortfolioAccountsByProfileIdMock.mockResolvedValue(0);

    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(screen.getByText('Onboarding section')).toBeVisible();
    expect(screen.queryByText('KPI section')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Gérer mes comptes' }),
    ).not.toBeInTheDocument();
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
    expect(screen.getByText('KPI section')).toBeVisible();
  });
});
