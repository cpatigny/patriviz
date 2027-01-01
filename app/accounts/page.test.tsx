import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import type React from 'react';

import type * as portfolioValuations from '@/lib/portfolio/portfolio-valuations';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const getProfileBillingUsageMock = jest.fn<() => Promise<unknown>>();
const listPrismaActivePortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaArchivedPortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const countPrismaPortfolioAccountsDeletionBlockingDataMock =
  jest.fn<(accounts: readonly unknown[]) => Promise<Map<string, number>>>();
const listPrismaPortfolioPositionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationTransactionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock =
  jest.fn<(input: { profileId: string }) => Promise<unknown>>();
const calculatePortfolioAccountValuationTimelineMock = jest.fn();
const calculatePortfolioUnrealizedGainLossMock = jest.fn();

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

jest.mock('./_components/accounts-kpi-strip', () => ({
  AccountsKpiStrip: () => <section aria-label="Synthèse patrimoniale" />,
}));

jest.mock('./_components/accounts-list-interactive-region', () => ({
  AccountsListInteractiveRegion: ({
    children,
    emptyStateProps,
  }: {
    children: React.ReactNode;
    emptyStateProps?: { portfolioAccountLimitReached: boolean };
  }) => (
    <>
      {children ??
        (emptyStateProps ? (
          <span>
            {emptyStateProps.portfolioAccountLimitReached
              ? 'Upgrade compte requis'
              : 'Ajout compte'}
          </span>
        ) : null)}
    </>
  ),
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: getAuthenticatedAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/billing/billing-usage', () => ({
  getProfileBillingUsage: getProfileBillingUsageMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  countPrismaPortfolioAccountsDeletionBlockingData:
    countPrismaPortfolioAccountsDeletionBlockingDataMock,
  listPrismaActivePortfolioAccountsByProfileId:
    listPrismaActivePortfolioAccountsByProfileIdMock,
  listPrismaArchivedPortfolioAccountsByProfileId:
    listPrismaArchivedPortfolioAccountsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-repository', () => ({
  listPrismaActivePortfolioAccountAnalyticsAggregateCoverage:
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock,
}));

jest.mock('@/lib/portfolio/portfolio-performance', () => ({
  calculatePortfolioUnrealizedGainLoss:
    calculatePortfolioUnrealizedGainLossMock,
}));

jest.mock('@/lib/portfolio/portfolio-corporate-action-repository', () => ({
  listPrismaPortfolioCorporateActionsByProfileId: jest.fn(async () => []),
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByProfileId:
    listPrismaPortfolioPositionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  listPrismaPortfolioCalculationTransactionsByProfileId:
    listPrismaPortfolioCalculationTransactionsByProfileIdMock,
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId:
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  listPrismaLatestActivePortfolioAccountValuationsByProfileId:
    listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock,
  listPrismaLatestActivePortfolioPositionValuationsByProfileId:
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId:
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuations', () => ({
  ...jest.requireActual<typeof portfolioValuations>(
    '@/lib/portfolio/portfolio-valuations',
  ),
  calculatePortfolioAccountValuationTimeline:
    calculatePortfolioAccountValuationTimelineMock,
}));

jest.mock('./add-portfolio-account-dialog', () => ({
  AddPortfolioAccountDialog: ({
    portfolioAccountLimitReached,
  }: {
    portfolioAccountLimitReached?: boolean;
  }) => (
    <span>
      {portfolioAccountLimitReached ? 'Upgrade compte requis' : 'Ajout compte'}
    </span>
  ),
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
    getProfileBillingUsageMock.mockResolvedValue({
      entitlements: {
        portfolioAccountLimit: 1,
      },
      usage: {
        portfolioAccountCount: 0,
      },
    });
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([]);
    listPrismaArchivedPortfolioAccountsByProfileIdMock.mockResolvedValue([]);
    countPrismaPortfolioAccountsDeletionBlockingDataMock.mockResolvedValue(
      new Map(),
    );
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: [],
        aggregates: [],
      },
    );
    calculatePortfolioAccountValuationTimelineMock.mockReturnValue([]);
    calculatePortfolioUnrealizedGainLossMock.mockReturnValue(null);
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

  it('passes the quota reached state to account creation dialogs', async () => {
    getProfileBillingUsageMock.mockResolvedValue({
      entitlements: {
        portfolioAccountLimit: 1,
      },
      usage: {
        portfolioAccountCount: 1,
      },
    });

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(screen.getAllByText('Upgrade compte requis')).toHaveLength(2);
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

  it('calculates exact group totals and counts unvalued matching accounts', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea-1', 'PEA Principal', 'PEA', false),
      createAccount('account-pea-2', 'PEA Linxea', 'PEA', false),
      createAccount('account-pea-3', 'PEA sans valeur', 'PEA', false),
    ]);
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: ['account-pea-1', 'account-pea-2', 'account-pea-3'],
        aggregates: [
          createAggregate('account-pea-1', '100.00'),
          createAggregate('account-pea-2', '250.00'),
          createAggregate('account-pea-3', null),
        ],
      },
    );

    const { loadAccountsListServerData } =
      await import('./_services/accounts-list-server-data');
    const data = await loadAccountsListServerData({
      profileId: 'profile-1',
    });
    const group = data.accountGroups.find(
      ({ category }) => category === 'INVESTMENT',
    );

    expect(group?.latestTotalValue).toBe('350.00');
    expect(group?.totalAccountCount).toBe(3);
  });

  it('calculates group metadata across the complete filtered result before pagination', async () => {
    const accounts = Array.from({ length: 10 }, (_, index) =>
      createAccount(
        `account-${index + 1}`,
        `Linxea PEA ${index + 1}`,
        'PEA',
        false,
      ),
    );
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue(
      accounts,
    );
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: accounts.map(({ id }) => id),
        aggregates: accounts.map(({ id }, index) =>
          createAggregate(
            id,
            index === 0 ? '100.00' : index === 9 ? '250.00' : null,
          ),
        ),
      },
    );

    const { loadAccountsListServerData } =
      await import('./_services/accounts-list-server-data');
    const data = await loadAccountsListServerData({
      page: '1',
      profileId: 'profile-1',
      search: 'linxea',
    });
    const group = data.accountGroups.find(
      ({ category }) => category === 'INVESTMENT',
    );

    expect(group?.accounts).toHaveLength(9);
    expect(group?.latestTotalValue).toBe('350.00');
    expect(group?.totalAccountCount).toBe(10);
  });

  it('paginates account rows on the server', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue(
      Array.from({ length: 10 }, (_, index) =>
        createAccount(`account-${index + 1}`, `Compte ${index + 1}`, 'PEA'),
      ),
    );

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(screen.getByText('Compte 1')).toBeVisible();
    expect(screen.getByText('Compte 9')).toBeVisible();
    expect(screen.queryByText('Compte 10')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute(
      'href',
      '/accounts?page=2',
    );
  });

  it('filters account rows by the URL search query and preserves it in pagination links', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Principal', 'PEA', false),
      createAccount('account-pee', 'Plan entreprise', 'PEE', false),
      ...Array.from({ length: 9 }, (_, index) =>
        createAccount(
          `account-extra-${index + 1}`,
          `PEA complémentaire ${index + 1}`,
          'PEA',
          false,
        ),
      ),
    ]);

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({ search: 'pea' }),
      }),
    );

    expect(screen.getByText('PEA Principal')).toBeVisible();
    expect(screen.queryByText('Plan entreprise')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute(
      'href',
      '/accounts?search=pea&page=2',
    );
  });

  it('filters archived accounts without returning matching active accounts', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-active', 'PEA actif', 'PEA', false),
    ]);
    listPrismaArchivedPortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-archived', 'PEA archivé', 'PEA', true),
    ]);

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({ search: 'pea', status: 'archived' }),
      }),
    );

    expect(screen.getByText('PEA archivé')).toBeVisible();
    expect(screen.queryByText('PEA actif')).not.toBeInTheDocument();
  });

  it('clamps a requested page beyond the filtered result count', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Principal', 'PEA', false),
      ...Array.from({ length: 9 }, (_, index) =>
        createAccount(
          `account-livret-${index + 1}`,
          `Livret ${index + 1}`,
          'LIVRET_A',
          false,
        ),
      ),
    ]);

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({ page: '3', search: 'pea' }),
      }),
    );

    expect(screen.getByText('PEA Principal')).toBeVisible();
    expect(screen.queryByText('Livret 1')).not.toBeInTheDocument();
  });

  it('renders the requested account page', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue(
      Array.from({ length: 10 }, (_, index) =>
        createAccount(`account-${index + 1}`, `Compte ${index + 1}`, 'PEA'),
      ),
    );

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({ page: '2' }),
      }),
    );

    expect(screen.queryByText('Compte 1')).not.toBeInTheDocument();
    expect(screen.getByText('Compte 10')).toBeVisible();
  });

  it('shows latest value and latent gain metrics on account rows', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA actif', 'PEA'),
    ]);
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      {
        id: 'position-1',
        isArchived: false,
        portfolioAccountId: 'account-pea',
      },
    ]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [
        {
          amount: '500.00',
          executedAt: new Date('2026-05-01T00:00:00.000Z'),
          id: 'transaction-1',
          kind: 'CASH_DEPOSIT',
          portfolioAccountId: 'account-pea',
          portfolioPositionId: null,
        },
      ],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
      [
        {
          id: 'valuation-1',
          portfolioAccountId: 'account-pea',
          portfolioPositionId: 'position-1',
        },
      ],
    );
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [
        {
          accountId: 'account-pea',
          cashBalance: '500.00',
        },
      ],
    );
    listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          accountId: 'account-pea',
          latestValuedAt: new Date('2026-05-02T00:00:00.000Z'),
          positionValueTotal: '12000.00',
        },
      ],
    );
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
          value: '12000.00',
        },
      ],
    );
    calculatePortfolioAccountValuationTimelineMock.mockReturnValue([
      {
        cashBalance: '500.00',
        positionValueTotal: '12000.00',
        totalValue: '12500.00',
        valuedAt: new Date('2026-05-02T00:00:00.000Z'),
      },
    ]);
    calculatePortfolioUnrealizedGainLossMock.mockReturnValue({
      amount: '1500.00',
      rate: 0.1364,
    });

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    const accountLink = screen.getByRole('link', {
      name: 'Ouvrir PEA actif',
    });
    expect(within(accountLink).getByText('Dernière valeur')).toBeVisible();
    expect(
      within(accountLink).getByText(hasNormalizedText('12 500,00 €')),
    ).toBeVisible();
    expect(
      within(accountLink).getByText('Valorisé au 2 mai 2026'),
    ).toBeVisible();
    expect(within(accountLink).getByText('Plus-value latente')).toBeVisible();
    expect(
      within(accountLink).getByText(hasNormalizedText('+1 500,00 €')),
    ).toBeVisible();
    expect(
      within(accountLink).getByText(hasNormalizedText('+13,6 %')),
    ).toBeVisible();
  });

  it('rebuilds active account row totals with current cash', async () => {
    const transactions = [
      {
        amount: '500.00',
        executedAt: new Date('2026-06-06T00:00:00.000Z'),
        id: 'transaction-deposit',
        kind: 'CASH_DEPOSIT',
        portfolioAccountId: 'account-life',
        portfolioPositionId: null,
      },
      {
        amount: '500.00',
        executedAt: new Date('2026-06-09T00:00:00.000Z'),
        id: 'transaction-buy',
        kind: 'BUY',
        portfolioAccountId: 'account-life',
        portfolioPositionId: 'position-smh',
      },
    ];
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-life', 'Assurance vie', 'LIFE_INSURANCE', false),
    ]);
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      {
        id: 'position-smh',
        isArchived: false,
        label: 'VanEck Semiconductor ETF',
        portfolioAccountId: 'account-life',
        symbol: null,
      },
    ]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      transactions,
    );
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          portfolioPositionId: 'position-smh',
          valuedAt: new Date('2026-06-06T00:00:00.000Z'),
          value: '1058.84',
        },
      ],
    );
    calculatePortfolioAccountValuationTimelineMock.mockReturnValue([
      {
        cashBalance: '500.00',
        positionValueTotal: '1058.84',
        totalValue: '1558.84',
        valuedAt: new Date('2026-06-06T00:00:00.000Z'),
      },
    ]);

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(
      listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(calculatePortfolioAccountValuationTimelineMock).toHaveBeenCalledWith(
      transactions,
      [
        expect.objectContaining({
          portfolioAccountId: 'account-life',
          portfolioPositionId: 'position-smh',
          value: '1058.84',
          valuedAt: new Date('2026-06-06T00:00:00.000Z'),
        }),
      ],
      [
        expect.objectContaining({
          id: 'position-smh',
          portfolioAccountId: 'account-life',
        }),
      ],
      'LIFE_INSURANCE',
      { corporateActions: [], includeValuationCoverage: false },
    );
    expect(
      within(
        screen.getByRole('link', { name: 'Ouvrir Assurance vie' }),
      ).getByText(hasNormalizedText('1 058,84 €')),
    ).toBeVisible();
  });

  it('uses fresh analytics aggregates for active rows without full histories', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA actif', 'PEA', false),
    ]);
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: ['account-pea'],
        aggregates: [
          {
            latestTotalValue: '12500.00',
            latestValuedAt: new Date('2026-05-02T00:00:00.000Z'),
            portfolioAccountId: 'account-pea',
            unrealizedGainLossAmount: '1500.00',
            unrealizedGainLossRate: '0.1364',
          },
        ],
      },
    );

    const { default: AccountsPage } = await import('./page');

    render(
      await AccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(
      listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock,
    ).toHaveBeenCalledWith({ profileId: 'profile-1' });
    expect(
      listPrismaPortfolioCalculationTransactionsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
    ).not.toHaveBeenCalled();
    const accountLink = screen.getByRole('link', {
      name: 'Ouvrir PEA actif',
    });
    expect(
      within(accountLink).getByText(hasNormalizedText('12 500,00 €')),
    ).toBeVisible();
    expect(
      within(accountLink).getByText(hasNormalizedText('+1 500,00 €')),
    ).toBeVisible();
  });
});

function hasNormalizedText(expectedText: string) {
  return (content: string) =>
    content.replace(/\s/g, ' ').trim() === expectedText;
}

function createAccount(
  id: string,
  name: string,
  kind = 'PEA',
  isArchived = true,
) {
  return {
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    currency: 'EUR',
    id,
    institution: 'Boursobank',
    isArchived,
    kind,
    name,
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
  };
}

function createAggregate(
  portfolioAccountId: string,
  latestTotalValue: string | null,
) {
  return {
    latestTotalValue,
    latestValuedAt:
      latestTotalValue === null ? null : new Date('2026-05-02T00:00:00.000Z'),
    portfolioAccountId,
    unrealizedGainLossAmount: null,
    unrealizedGainLossRate: null,
  };
}
