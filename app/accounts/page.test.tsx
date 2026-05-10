import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const listPrismaActivePortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaArchivedPortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const countPrismaPortfolioAccountsDeletionBlockingDataMock =
  jest.fn<(accounts: readonly unknown[]) => Promise<Map<string, number>>>();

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

jest.mock('@/components/ui/action', () => ({
  ActionArrowLink: ({ children }: { children: React.ReactNode }) => (
    <a>{children}</a>
  ),
}));

jest.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => (
    <section>{children}</section>
  ),
  CardDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  CardTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
}));

jest.mock('@/components/ui/card-label', () => ({
  CardLabel: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

jest.mock('@/components/ui/tabs', () => ({
  TabsLink: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  TabsNavigationList: ({ children }: { children: React.ReactNode }) => (
    <nav>{children}</nav>
  ),
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: getAuthenticatedAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  countPrismaPortfolioAccountsDeletionBlockingData:
    countPrismaPortfolioAccountsDeletionBlockingDataMock,
  listPrismaActivePortfolioAccountsByProfileId:
    listPrismaActivePortfolioAccountsByProfileIdMock,
  listPrismaArchivedPortfolioAccountsByProfileId:
    listPrismaArchivedPortfolioAccountsByProfileIdMock,
}));

jest.mock('./add-portfolio-account-dialog', () => ({
  AddPortfolioAccountDialog: () => null,
}));

jest.mock('./delete-portfolio-account-button', () => ({
  DeletePortfolioAccountButton: ({
    hasLinkedData,
  }: {
    hasLinkedData: boolean;
  }) => <button>{hasLinkedData ? 'Suppression bloquée' : 'Supprimer'}</button>,
}));

jest.mock('./portfolio-account-kind-icon', () => ({
  PortfolioAccountKindIcon: () => null,
}));

jest.mock('./restore-portfolio-account-button', () => ({
  RestorePortfolioAccountButton: () => <button>Restaurer</button>,
}));

describe('AccountsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthenticatedAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    getCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
    });
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([]);
    listPrismaArchivedPortfolioAccountsByProfileIdMock.mockResolvedValue([]);
    countPrismaPortfolioAccountsDeletionBlockingDataMock.mockResolvedValue(
      new Map(),
    );
  });

  it('loads archived linked-data counts in one bulk repository call', async () => {
    listPrismaArchivedPortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-1', 'PEA archivé'),
      createAccount('account-2', 'CTO archivé'),
    ]);
    countPrismaPortfolioAccountsDeletionBlockingDataMock.mockResolvedValue(
      new Map([
        ['account-1', 2],
        ['account-2', 0],
      ]),
    );

    const { default: AccountsPage } = await import('./page');

    await AccountsPage({
      searchParams: Promise.resolve({ status: 'archived' }),
    });

    expect(
      countPrismaPortfolioAccountsDeletionBlockingDataMock,
    ).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'account-1', kind: 'PEA' }),
      expect.objectContaining({ id: 'account-2', kind: 'PEA' }),
    ]);
  });

  it('does not load linked-data counts for active accounts', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-1', 'PEA actif'),
    ]);

    const { default: AccountsPage } = await import('./page');

    await AccountsPage({
      searchParams: Promise.resolve({}),
    });

    expect(
      countPrismaPortfolioAccountsDeletionBlockingDataMock,
    ).not.toHaveBeenCalled();
  });

  it('groups active accounts by portfolio category', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA actif', 'PEA'),
      createAccount('account-pee', 'PEE entreprise', 'PEE'),
      createAccount('account-livret-a', 'Livret A sécurité', 'LIVRET_A'),
      createAccount('account-crypto', 'Wallet crypto', 'CRYPTO'),
    ]);

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Investissement' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Épargne salariale' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Épargne bancaire' }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Crypto' })).toBeVisible();
    expect(screen.getByText('PEA actif')).toBeVisible();
    expect(screen.getByText('PEE entreprise')).toBeVisible();
    expect(screen.getByText('Livret A sécurité')).toBeVisible();
    expect(screen.getByText('Wallet crypto')).toBeVisible();
  });
});

function createAccount(id: string, name: string, kind = 'PEA') {
  return {
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    currency: 'EUR',
    id,
    institution: 'Boursobank',
    isArchived: true,
    kind,
    name,
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
  };
}
