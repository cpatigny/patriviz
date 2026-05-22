import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const findAdminAccountDetailByIdMock =
  jest.fn<(userId: string) => Promise<unknown>>();
const notFoundMock = jest.fn<() => never>();

jest.mock('next/navigation', () => ({
  notFound: notFoundMock,
}));

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));

jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/admin/admin-page-header', () => ({
  AdminPageHeader: ({
    actions,
    description,
    title,
  }: {
    actions: React.ReactNode;
    description: string;
    title: string;
  }) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
      {actions}
    </header>
  ),
}));

jest.mock('@/components/admin/admin-table-card', () => ({
  AdminTableCard: ({
    actions,
    children,
    description,
    title,
  }: {
    actions?: React.ReactNode;
    children: React.ReactNode;
    description: string;
    title: string;
  }) => (
    <section>
      <h2>{title}</h2>
      <p>{description}</p>
      {actions}
      {children}
    </section>
  ),
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/accounts-admin-repository', () => ({
  findAdminAccountDetailById: findAdminAccountDetailByIdMock,
}));

describe('AdminAccountDetailPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    notFoundMock.mockImplementation(() => {
      throw new Error('NEXT_NOT_FOUND');
    });
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
    });
    findAdminAccountDetailByIdMock.mockResolvedValue({
      authProviders: [{ provider: 'google', type: 'oauth' }],
      counts: {
        portfolioAccounts: 2,
        portfolioImportBatches: 5,
        portfolioPositions: 3,
        portfolioTaxImportBatches: 6,
        portfolioTaxLots: 7,
        portfolioTransactions: 4,
        portfolioValuations: 8,
        sessions: 1,
      },
      email: 'owner@example.com',
      id: 'user-1',
      latestPortfolioActivityAt: new Date('2026-01-04T10:00:00.000Z'),
      latestSessionExpiresAt: new Date('2026-01-05T10:00:00.000Z'),
      name: 'Owner',
      profile: {
        displayName: 'Owner Profile',
        id: 'profile-1',
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwardTaxYear: null,
        taxCapitalLossCarryforwards: [],
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      profileCreatedAt: new Date('2026-01-02T10:00:00.000Z'),
      role: 'USER',
      status: 'ACTIVE',
    });
  });

  it('renders non-financial account details for admins', async () => {
    const { default: AdminAccountDetailPage } = await import('./page');

    render(
      await AdminAccountDetailPage({
        params: Promise.resolve({ userId: 'user-1' }),
      }),
    );

    expect(findAdminAccountDetailByIdMock).toHaveBeenCalledWith('user-1');
    expect(
      screen.getByRole('heading', { name: 'owner@example.com' }),
    ).toBeVisible();
    expect(screen.getByText('Owner Profile')).toBeVisible();
    expect(screen.getByText('google (oauth)')).toBeVisible();
    expect(screen.getByText('Comptes portefeuille')).toBeVisible();
    expect(screen.getByText('Historique fiscal')).toBeVisible();
    expect(
      screen.getByText(/Cette page ne montre pas les montants/u),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Exporter les données/u }),
    ).toHaveAttribute('href', '/admin/accounts/user-1/export');
    expect(
      screen.getByRole('link', { name: /Retour aux utilisateurs/u }),
    ).toHaveAttribute('href', '/admin/accounts');
  });

  it('returns not found for unknown users', async () => {
    findAdminAccountDetailByIdMock.mockResolvedValue(null);
    const { default: AdminAccountDetailPage } = await import('./page');

    await expect(
      AdminAccountDetailPage({
        params: Promise.resolve({ userId: 'missing-user' }),
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
