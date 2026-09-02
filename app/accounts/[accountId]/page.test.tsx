import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type * as AccountDetailLoadingShellModule from './_components/account-detail-loading-shell';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const getProfileBillingUsageMock = jest.fn<() => Promise<unknown>>();
const findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock =
  jest.fn<() => Promise<unknown>>();
const listPrismaPortfolioPositionsByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioTransactionsPageByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown>>();
const listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioTaxLotsByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown>>();
const listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const countPrismaPortfolioAccountDeletionBlockingDataMock =
  jest.fn<(accountId: string, accountKind: string) => Promise<number>>();
const findPrismaEarliestPortfolioAccountHistoricalDataDateMock =
  jest.fn<(input: unknown) => Promise<Date | null>>();
const listPrismaPortfolioCorporateActionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const findUsablePrismaPortfolioAccountAnalyticsAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const listUsablePrismaPortfolioAccountTimelineAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
let shouldSuspendHeaderActionsOnBillingUsage = false;
const mockAccountHeaderActionsSection = jest.fn<
  (props: unknown) => React.ReactNode
>((props) => {
  if (shouldSuspendHeaderActionsOnBillingUsage) {
    throw (props as { billingUsagePromise: Promise<unknown> })
      .billingUsagePromise;
  }
  const presentation = (props as { presentation?: string }).presentation;

  return (
    <section>
      {presentation ? `Actions du compte ${presentation}` : 'Actions du compte'}
    </section>
  );
});
const mockAccountSummarySection = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>Résumé du compte</section>,
);
const mockAccountFiscalSection = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>Fiscalité du compte</section>,
);
const mockAccountOnboardingSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Démarrage du compte</section>);
const mockAccountDetailContentSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Contenu du compte</section>);
const mockAccountAnalysisSectionServer = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Analyse du compte</section>);
let shouldSuspendActiveSection = false;
const suspendedActiveSection = new Promise<never>(() => undefined);
const mockAccountDetailActiveSection = jest.fn<
  (props: unknown) => React.ReactNode
>(() => {
  if (shouldSuspendActiveSection) {
    throw suspendedActiveSection;
  }

  return <section>Section active du compte</section>;
});
const mockAccountDetailNavigation = jest.fn<
  (props: { activePanel: React.ReactNode }) => React.ReactNode
>(({ activePanel }) => <section>{activePanel}</section>);

jest.mock('next/navigation', () => ({
  notFound: jest.fn(),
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
  ActionLink: ({ children }: { children: React.ReactNode }) => (
    <a>{children}</a>
  ),
  BackLink: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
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
  countPrismaPortfolioAccountDeletionBlockingData:
    countPrismaPortfolioAccountDeletionBlockingDataMock,
  findPrismaEarliestPortfolioAccountHistoricalDataDate:
    findPrismaEarliestPortfolioAccountHistoricalDataDateMock,
  findPrismaPortfolioAccountByIdForProfileIncludingArchived:
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock,
}));

jest.mock('@/lib/portfolio/portfolio-corporate-action-repository', () => ({
  listPrismaPortfolioCorporateActionsByAccountIdForProfile:
    listPrismaPortfolioCorporateActionsByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-repository', () => ({
  findUsablePrismaPortfolioAccountAnalyticsAggregate:
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
}));

jest.mock(
  '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository',
  () => ({
    listUsablePrismaPortfolioAccountTimelineAggregate:
      listUsablePrismaPortfolioAccountTimelineAggregateMock,
  }),
);

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByAccountIdForProfile:
    listPrismaPortfolioPositionsByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile:
    getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock,
  listPrismaPortfolioCalculationTransactionsByAccountIdForProfile:
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
  listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfile:
    listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfileMock,
  listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile:
    listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock,
  listPrismaPortfolioTransactionsPageByAccountIdForProfile:
    listPrismaPortfolioTransactionsPageByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByAccountIdForProfile:
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
}));

jest.mock(
  '@/lib/portfolio/tax/imports/portfolio-tax-import-repository',
  () => ({
    listPrismaPortfolioTaxImportBatchesByAccountIdForProfile:
      listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock,
  }),
);

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile:
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock,
  listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile:
    listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock,
  listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile:
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
  listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile:
    listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock,
  listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile:
    listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock,
}));

jest.mock('./_components/account-header-actions-section', () => ({
  AccountHeaderActionsSection: (props: unknown) =>
    mockAccountHeaderActionsSection(props),
}));

jest.mock('./_components/account-detail-loading-shell', () => {
  const actual = jest.requireActual<typeof AccountDetailLoadingShellModule>(
    './_components/account-detail-loading-shell',
  );

  return {
    ...actual,
    AccountHeaderActionsSkeleton: () => (
      <section>Chargement des actions</section>
    ),
  };
});

jest.mock('./_components/account-summary-section', () => ({
  AccountSummarySection: (props: unknown) => mockAccountSummarySection(props),
}));

jest.mock('./_components/account-onboarding-section', () => ({
  AccountOnboardingSection: (props: unknown) =>
    mockAccountOnboardingSection(props),
}));

jest.mock('./_tax/account-fiscal-section', () => ({
  AccountFiscalSection: (props: unknown) => mockAccountFiscalSection(props),
}));

jest.mock('./_components/account-detail-content-section', () => ({
  AccountDetailContentSection: (props: unknown) =>
    mockAccountDetailContentSection(props),
}));

jest.mock('./_components/account-analysis-section-server', () => ({
  AccountAnalysisSectionServer: (props: unknown) =>
    mockAccountAnalysisSectionServer(props),
}));

jest.mock('./_components/account-detail-active-section', () => ({
  AccountDetailActiveSection: (props: unknown) =>
    mockAccountDetailActiveSection(props),
}));

jest.mock('./_components/account-detail-navigation', () => ({
  AccountDetailNavigation: (props: { activePanel: React.ReactNode }) =>
    mockAccountDetailNavigation(props),
  AccountDetailNavigationSkeleton: () => (
    <nav data-testid="account-navigation-skeleton" />
  ),
}));

jest.mock('./_tax/account-tax-import-card', () => ({
  AccountTaxImportCard: () => <section>Import fiscal du compte</section>,
}));

describe('AccountDetailPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    shouldSuspendActiveSection = false;
    shouldSuspendHeaderActionsOnBillingUsage = false;
    getAuthenticatedAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    getCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
    });
    getProfileBillingUsageMock.mockResolvedValue({
      entitlements: {
        positionLimit: null,
        portfolioImportsIncluded: true,
      },
      usage: {
        portfolioPositionCount: 0,
      },
    });
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([]);
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyTransactions: false },
    );
    listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioTransactionsPageByAccountIdForProfileMock.mockResolvedValue(
      {
        currentPage: 1,
        items: [],
        pageCount: 1,
        totalCount: 0,
      },
    );
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock.mockResolvedValue([]);
    listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyValuationSnapshots: false },
    );
    listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock.mockResolvedValue(
      {
        currentPage: 1,
        items: [],
        pageCount: 1,
        totalCount: 0,
      },
    );
    countPrismaPortfolioAccountDeletionBlockingDataMock.mockResolvedValue(0);
    findPrismaEarliestPortfolioAccountHistoricalDataDateMock.mockResolvedValue(
      null,
    );
    listPrismaPortfolioCorporateActionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue(
      null,
    );
  });

  it('keeps frequent questions out of the persistent page flow', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );
    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    expect(
      screen.queryByRole('heading', { name: 'Questions fréquentes' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Ouvrir les questions fréquentes — Aide',
      }),
    ).toBeVisible();
  });

  it('streams account identity and summary while billing controls wait', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );
    const billingUsage = createDeferredPromise<unknown>();
    getProfileBillingUsageMock.mockReturnValueOnce(billingUsage.promise);
    shouldSuspendHeaderActionsOnBillingUsage = true;

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    expect(screen.getByRole('heading', { name: 'LDDS' })).toBeVisible();
    expect(screen.getByText('Résumé du compte')).toBeVisible();
    expect(screen.getByText('Chargement des actions')).toBeVisible();
  });

  it('resolves unsupported fiscal URLs after account loading and wraps one active server section', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.livretA),
    );

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
        searchParams: Promise.resolve({ tab: 'fiscal' }),
      }),
    );

    expect(mockAccountDetailNavigation).toHaveBeenCalledWith(
      expect.objectContaining({ initialTab: 'positions' }),
    );
    expect(mockAccountDetailActiveSection).toHaveBeenCalledWith(
      expect.objectContaining({ activeTab: 'positions' }),
    );
    expect(mockAccountFiscalSection).not.toHaveBeenCalled();
    expect(mockAccountDetailContentSection).not.toHaveBeenCalled();
  });

  it('keeps a supported fiscal URL as the only active account section', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
        searchParams: Promise.resolve({ tab: 'fiscal' }),
      }),
    );

    expect(mockAccountDetailNavigation).toHaveBeenCalledWith(
      expect.objectContaining({ initialTab: 'fiscal' }),
    );
    expect(mockAccountDetailActiveSection).toHaveBeenCalledWith(
      expect.objectContaining({ activeTab: 'fiscal' }),
    );
    expect(mockAccountFiscalSection).not.toHaveBeenCalled();
    expect(mockAccountDetailContentSection).not.toHaveBeenCalled();
  });

  it('keeps a suspended active section inside the loaded navigation wrapper geometry', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );
    shouldSuspendActiveSection = true;

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    const navigation = screen.getByTestId('account-navigation-skeleton');
    const register = screen.getByTestId('account-register-skeleton');
    const contentGroup = navigation.parentElement;

    expect(contentGroup).toContainElement(register);
    expect(contentGroup).toHaveClass('flex', 'flex-col', 'gap-6');
  });

  it('allows deleting an archived single-balance account with only its required position', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createArchivedAccount(PORTFOLIO_ACCOUNT_KINDS.ldds),
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      { id: 'position-balance' },
    ]);
    countPrismaPortfolioAccountDeletionBlockingDataMock.mockResolvedValue(0);

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    expect(
      countPrismaPortfolioAccountDeletionBlockingDataMock,
    ).toHaveBeenCalledWith('account-1', PORTFOLIO_ACCOUNT_KINDS.ldds);
    expect(mockAccountHeaderActionsSection).toHaveBeenCalledWith(
      expect.objectContaining({
        account: expect.objectContaining({
          id: 'account-1',
          isArchived: true,
        }),
        accountDeletionBlockingDataCountPromise: expect.any(Promise),
        accountDetailDataLoaders: expect.objectContaining({
          positionShells: expect.any(Function),
          transactionHistoryPresence: expect.any(Function),
          valuationHistoryPresence: expect.any(Function),
        }),
      }),
    );
  });

  it('keeps active account kind editing locked by any linked position data', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.ldds),
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      { id: 'position-balance' },
    ]);

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    expect(screen.getByText('Actions du compte')).toBeVisible();
    expect(screen.getByText('Établissement')).toBeVisible();
    expect(screen.getByText('Non renseigné')).toBeVisible();
    expect(screen.getByText('Date d’ouverture')).toBeVisible();
    expect(screen.getByText('12/04/2021')).toBeVisible();
    expect(
      countPrismaPortfolioAccountDeletionBlockingDataMock,
    ).not.toHaveBeenCalled();

    const headerProps = mockAccountHeaderActionsSection.mock.calls[0]?.[0] as {
      accountDetailDataLoaders: {
        positionShells: () => Promise<unknown>;
        transactionHistoryPresence: () => Promise<unknown>;
        valuationHistoryPresence: () => Promise<unknown>;
      };
    };
    await expect(
      headerProps.accountDetailDataLoaders.positionShells(),
    ).resolves.toEqual([{ id: 'position-balance' }]);
    await expect(
      headerProps.accountDetailDataLoaders.transactionHistoryPresence(),
    ).resolves.toEqual(
      expect.objectContaining({
        hasAnyTransactions: false,
      }),
    );
    await expect(
      headerProps.accountDetailDataLoaders.valuationHistoryPresence(),
    ).resolves.toEqual(
      expect.objectContaining({
        hasAnyValuationSnapshots: false,
      }),
    );
  });

  it('keeps inactive history pages lazy while retaining URL filters', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );
    listPrismaPortfolioTransactionsPageByAccountIdForProfileMock.mockResolvedValue(
      {
        currentPage: 2,
        items: [{ id: 'transaction-page-row' }],
        pageCount: 4,
        totalCount: 35,
      },
    );
    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
        searchParams: Promise.resolve({
          opEnd: '2026-12-31',
          opKind: 'BUY',
          opPage: '2',
          opQuery: 'air liquide',
          opStart: '2026-01-01',
          tab: 'transactions',
          valEnd: '2026-10-31',
          valPage: '3',
          valPosition: 'position-1',
          valQuery: 'cw8',
          valStart: '2026-03-01',
        }),
      }),
    );

    const activeSectionProps = mockAccountDetailActiveSection.mock
      .calls[0]?.[0] as {
      accountDetailDataLoaders: {
        transactionPage: () => Promise<unknown>;
        valuationSnapshotGroupPage: () => Promise<unknown>;
      };
      activeTab: string;
    };
    expect(activeSectionProps.activeTab).toBe('transactions');
    await expect(
      activeSectionProps.accountDetailDataLoaders.transactionPage(),
    ).resolves.toEqual(
      expect.objectContaining({
        currentPage: 2,
        items: [{ id: 'transaction-page-row' }],
        totalCount: 35,
      }),
    );
    expect(
      listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioTransactionsPageByAccountIdForProfileMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      currentPage: 2,
      filters: {
        endDate: '2026-12-31',
        kind: 'BUY',
        query: 'air liquide',
        startDate: '2026-01-01',
      },
      pageSize: 10,
      profileId: 'profile-1',
    });
  });

  it('passes the same account detail loaders to streamed sections', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    const summaryLoaders = (
      mockAccountSummarySection.mock.calls[0]?.[0] as {
        accountDetailDataLoaders: unknown;
      }
    ).accountDetailDataLoaders;
    const onboardingLoaders = (
      mockAccountOnboardingSection.mock.calls[0]?.[0] as {
        accountDetailDataLoaders: unknown;
      }
    ).accountDetailDataLoaders;
    const activeSectionLoaders = (
      mockAccountDetailActiveSection.mock.calls[0]?.[0] as {
        accountDetailDataLoaders: unknown;
      }
    ).accountDetailDataLoaders;
    const analysisLoaders = (
      mockAccountAnalysisSectionServer.mock.calls[0]?.[0] as {
        accountDetailDataLoaders: unknown;
      }
    ).accountDetailDataLoaders;

    expect(onboardingLoaders).toBe(summaryLoaders);
    expect(activeSectionLoaders).toBe(summaryLoaders);
    expect(analysisLoaders).toBe(summaryLoaders);
  });

  it('places the overview analysis before the account register', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );

    const { default: AccountDetailPage } = await import('./page');

    const { container } = render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    expect(container.textContent).toContain(
      'Résumé du compteDémarrage du compteAnalyse du compteSection active du compte',
    );
  });
});

function createArchivedAccount(kind: string) {
  return {
    ...createActiveAccount(kind),
    isArchived: true,
  };
}

function createActiveAccount(kind: string) {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind,
    name: 'LDDS',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createDeferredPromise<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}
