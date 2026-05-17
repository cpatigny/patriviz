import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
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

jest.mock('./_components/dashboard-kpi-section', () => ({
  DashboardKpiSection: mockDashboardKpiSection,
}));

jest.mock('./_components/dashboard-activity-section', () => ({
  DashboardActivitySection: mockDashboardActivitySection,
}));

jest.mock('./_components/dashboard-deferred-sections', () => ({
  DashboardDeferredSections: mockDashboardDeferredSections,
}));

jest.mock('./_components/dashboard-allocation-section', () => ({
  DashboardAllocationSection: mockDashboardAllocationSection,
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
    });
    expect(mockDashboardAllocationSection.mock.calls[0]?.[0]).toEqual({
      profileId: 'profile-1',
    });
  });
});
