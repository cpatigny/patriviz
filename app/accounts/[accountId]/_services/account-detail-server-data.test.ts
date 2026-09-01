import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { ProfileSummary } from '@/lib/auth/profile';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioCorporateActionSummary,
  PortfolioAccountDetail,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import type { AccountDetailServerDataLoaders } from './account-detail-server-data';
import { ACCOUNT_DETAIL_TAB_VALUES } from '../_components/account-detail-tab-values';

type AccountDetailFreshnessSummary = Awaited<
  ReturnType<AccountDetailServerDataLoaders['positionFreshness']>
>;

const listPrismaPortfolioPositionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCorporateActionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<AccountDetailFreshnessSummary>>();
const getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown>>();
const getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<AccountDetailFreshnessSummary>>();
const listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioTransactionsPageByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const listPrismaPortfolioTaxLotsByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown>>();
const getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<AccountDetailFreshnessSummary>>();
const listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const findUsablePrismaPortfolioAccountAnalyticsAggregateMock =
  jest.fn<
    (input: {
      portfolioAccountId: string;
      profileId: string;
    }) => Promise<unknown>
  >();
const listUsablePrismaPortfolioAccountTimelineAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const findPrismaEarliestPortfolioAccountHistoricalDataDateMock =
  jest.fn<(input: unknown) => Promise<Date | null>>();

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

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaEarliestPortfolioAccountHistoricalDataDate:
    findPrismaEarliestPortfolioAccountHistoricalDataDateMock,
}));

jest.mock('@/lib/portfolio/portfolio-corporate-action-repository', () => ({
  listPrismaPortfolioCorporateActionsByAccountIdForProfile:
    listPrismaPortfolioCorporateActionsByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  getPrismaPortfolioPositionFreshnessByAccountIdForProfile:
    getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock,
  listPrismaPortfolioPositionsByAccountIdForProfile:
    listPrismaPortfolioPositionsByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  getPrismaPortfolioTransactionFreshnessByAccountIdForProfile:
    getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock,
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

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  getPrismaPortfolioValuationFreshnessByAccountIdForProfile:
    getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock,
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

const accountDetailRepositoryMocks = {
  accountAggregate: findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
  accountTimelineAggregate:
    listUsablePrismaPortfolioAccountTimelineAggregateMock,
  corporateActions:
    listPrismaPortfolioCorporateActionsByAccountIdForProfileMock,
  earliestHistoricalDataDate:
    findPrismaEarliestPortfolioAccountHistoricalDataDateMock,
  latestPositionValuations:
    listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock,
  onboardingTransactions:
    listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfileMock,
  positionFreshness:
    getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock,
  positionShells: listPrismaPortfolioPositionsByAccountIdForProfileMock,
  taxLots: listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
  transactionFreshness:
    getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock,
  transactionHistoryPresence:
    getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock,
  transactionKindFilterSummaries:
    listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock,
  transactionPage: listPrismaPortfolioTransactionsPageByAccountIdForProfileMock,
  transactions:
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
  valuationFreshness:
    getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock,
  valuationHistoryPresence:
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock,
  valuationPositionFilterSummaries:
    listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock,
  valuationSnapshotGroupPage:
    listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock,
  valuationSnapshots:
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
} as const;

type AccountDetailRepositoryName = keyof typeof accountDetailRepositoryMocks;

describe('account detail server data split loaders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listPrismaPortfolioCorporateActionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([]);
    getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock.mockResolvedValue(
      { count: 0, latestUpdatedAt: null },
    );
    getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyTransactions: false },
    );
    getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock.mockResolvedValue(
      { count: 0, latestUpdatedAt: null },
    );
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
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
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyValuationSnapshots: false },
    );
    getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock.mockResolvedValue(
      { count: 0, latestUpdatedAt: null },
    );
    listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock.mockResolvedValue(
      [],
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
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue(
      null,
    );
    listUsablePrismaPortfolioAccountTimelineAggregateMock.mockResolvedValue([]);
    findPrismaEarliestPortfolioAccountHistoricalDataDateMock.mockResolvedValue(
      null,
    );
  });

  it('does not start repositories until a loader is consumed', async () => {
    const { createAccountDetailServerDataLoaders } =
      await import('./account-detail-server-data');

    const loaders = createAccountDetailServerDataLoaders({
      account: createAccount(),
      accountHistoryQuery: createHistoryQuery(),
      profile: createProfile(),
    });

    expect(loaders).toBeDefined();
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
  });

  it('starts a shared repository at most once per request', async () => {
    const { createAccountDetailServerDataLoaders } =
      await import('./account-detail-server-data');

    const loaders = createAccountDetailServerDataLoaders({
      account: createAccount(),
      accountHistoryQuery: createHistoryQuery(),
      profile: createProfile(),
    });

    await Promise.all([loaders.positionShells(), loaders.positionShells()]);
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
  });

  it('does not start freshness repositories until a loader is consumed', async () => {
    const { createAccountDetailServerDataLoaders } =
      await import('./account-detail-server-data');

    const loaders = createAccountDetailServerDataLoaders({
      account: createAccount(),
      accountHistoryQuery: createHistoryQuery(),
      profile: createProfile(),
    });

    expect(
      getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(loaders.positionFreshness).toBeDefined();
    expect(loaders.transactionFreshness).toBeDefined();
    expect(loaders.valuationFreshness).toBeDefined();
  });

  it('starts each freshness repository at most once per request', async () => {
    const { createAccountDetailServerDataLoaders } =
      await import('./account-detail-server-data');

    const loaders = createAccountDetailServerDataLoaders({
      account: createAccount(),
      accountHistoryQuery: createHistoryQuery(),
      profile: createProfile(),
    });

    await Promise.all([
      loaders.positionFreshness(),
      loaders.positionFreshness(),
      loaders.transactionFreshness(),
      loaders.transactionFreshness(),
      loaders.valuationFreshness(),
      loaders.valuationFreshness(),
    ]);

    expect(
      getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
  });

  it('loads operation history without valuation page or fiscal-lot queries', async () => {
    const {
      createAccountDetailServerDataLoaders,
      loadAccountDetailContentServerData,
    } = await import('./account-detail-server-data');

    await loadAccountDetailContentServerData({
      account: createAccount(),
      dataLoaders: createAccountDetailServerDataLoaders(createLoaderInput()),
      initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
      profile: createProfile(),
    });

    expectAccountDetailRepositoryCallCounts({
      corporateActions: 1,
      onboardingTransactions: 1,
      positionShells: 1,
      transactionHistoryPresence: 1,
      transactionKindFilterSummaries: 1,
      transactionPage: 1,
      valuationHistoryPresence: 1,
    });
  });

  it('loads no hidden paginated history queries for the supports tab', async () => {
    const {
      createAccountDetailServerDataLoaders,
      loadAccountDetailContentServerData,
    } = await import('./account-detail-server-data');

    await loadAccountDetailContentServerData({
      account: createAccount(),
      dataLoaders: createAccountDetailServerDataLoaders(createLoaderInput()),
      initialTab: ACCOUNT_DETAIL_TAB_VALUES.positions,
      profile: createProfile(),
    });

    expectAccountDetailRepositoryCallCounts({
      corporateActions: 1,
      latestPositionValuations: 1,
      positionShells: 1,
      taxLots: 1,
      transactionHistoryPresence: 1,
      transactions: 1,
      valuationHistoryPresence: 1,
      valuationSnapshots: 1,
    });
  });

  it('starts Supports tax lots with common histories and captures estimate time after they resolve', async () => {
    const { loadAccountDetailContentServerData } =
      await import('./account-detail-server-data');

    jest.useFakeTimers();

    try {
      jest.setSystemTime(new Date('2026-05-09T23:59:59.999Z'));
      const taxLotsRequested = createDeferredPromise<undefined>();
      const taxLots =
        createDeferredPromise<
          Awaited<ReturnType<AccountDetailServerDataLoaders['taxLots']>>
        >();
      const transactions =
        createDeferredPromise<
          Awaited<ReturnType<AccountDetailServerDataLoaders['transactions']>>
        >();
      const position = createPosition();
      const transaction = createTransaction({
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: position.id,
        quantity: '10.00000000',
      });
      const dataLoaders = createTestLoaders({
        accountHistoryQuery: createHistoryQuery(),
        latestPositionValuations: Promise.resolve([]),
        positionShells: Promise.resolve([position]),
        taxLots: taxLots.promise,
        transactionHistoryPresence: Promise.resolve({
          hasAnyTransactions: true,
        }),
        transactions: transactions.promise,
        valuationHistoryPresence: Promise.resolve({
          hasAnyValuationSnapshots: true,
        }),
        valuationSnapshots: Promise.resolve([
          createValuationSnapshot({ value: '1500.00' }),
        ]),
      });
      const loadTaxLots = dataLoaders.taxLots;
      const loadTaxLotsInParallel = jest.fn(() => {
        taxLotsRequested.resolve(undefined);
        return loadTaxLots();
      });
      dataLoaders.taxLots = loadTaxLotsInParallel;

      const resultPromise = loadAccountDetailContentServerData({
        account: createAccount({
          openedAt: new Date('2021-05-10T00:00:00.000Z'),
        }),
        dataLoaders,
        profile: createProfile(),
      });

      expect(loadTaxLotsInParallel).toHaveBeenCalledTimes(1);
      transactions.resolve([transaction]);
      await taxLotsRequested.promise;
      jest.setSystemTime(new Date('2026-05-10T00:00:00.000Z'));
      taxLots.resolve([]);

      await expect(resultPromise).resolves.toMatchObject({
        positionMetrics: [
          {
            estimatedNetUnrealizedGainLossAmount: 407,
            portfolioPositionId: position.id,
          },
        ],
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('loads valuation history without operation page or fiscal-lot queries', async () => {
    const {
      createAccountDetailServerDataLoaders,
      loadAccountDetailContentServerData,
    } = await import('./account-detail-server-data');

    await loadAccountDetailContentServerData({
      account: createAccount(),
      dataLoaders: createAccountDetailServerDataLoaders(createLoaderInput()),
      initialTab: ACCOUNT_DETAIL_TAB_VALUES.valuations,
      profile: createProfile(),
    });

    expectAccountDetailRepositoryCallCounts({
      corporateActions: 1,
      latestPositionValuations: 1,
      onboardingTransactions: 1,
      positionShells: 1,
      valuationHistoryPresence: 1,
      valuationPositionFilterSummaries: 1,
      valuationSnapshotGroupPage: 1,
      valuationSnapshots: 1,
    });
  });

  it('loads onboarding from filtered state without calculation histories', async () => {
    const {
      createAccountDetailServerDataLoaders,
      loadAccountOnboardingServerData,
    } = await import('./account-detail-server-data');

    await loadAccountOnboardingServerData({
      account: createAccount(),
      dataLoaders: createAccountDetailServerDataLoaders(createLoaderInput()),
    });

    expectAccountDetailRepositoryCallCounts({
      onboardingTransactions: 1,
      positionShells: 1,
      valuationHistoryPresence: 1,
    });
  });

  it('loads only fiscal repositories for the fiscality tab', async () => {
    const {
      createAccountDetailServerDataLoaders,
      loadAccountFiscalServerData,
    } = await import('./account-detail-server-data');

    await loadAccountFiscalServerData({
      dataLoaders: createAccountDetailServerDataLoaders(createLoaderInput()),
    });

    expectAccountDetailRepositoryCallCounts({
      positionShells: 1,
      taxLots: 1,
    });
  });

  it.each([
    {
      action: createCorporateAction(),
      averageCost: 50,
      expectedQuantity: '20.00000000',
      label: 'split',
    },
    {
      action: createCorporateAction({
        kind: 'REVERSE_SPLIT',
        ratioDenominator: 10,
        ratioNumerator: 1,
        resultingQuantity: '1.00000000',
      }),
      averageCost: 1000,
      expectedQuantity: '1.00000000',
      label: 'reverse split',
    },
  ])(
    'returns coherent display data after a $label',
    async ({ action, averageCost, expectedQuantity }) => {
      const { loadAccountDetailContentServerData } =
        await import('./account-detail-server-data');
      const transaction = createTransaction({
        amount: '1000.00',
        assetLabel: 'Air Liquide',
        assetSymbol: 'AI',
        assetType: 'STOCK',
        intradayOrder: 0,
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: 'position-1',
        quantity: '10.00000000',
        unitPrice: '100.00000000',
      });

      const result = await loadAccountDetailContentServerData({
        account: createAccount(),
        dataLoaders: createTestLoaders({
          accountHistoryQuery: createHistoryQuery(),
          corporateActions: Promise.resolve([action]),
          latestPositionValuations: Promise.resolve([]),
          positionShells: Promise.resolve([createPosition()]),
          taxLots: Promise.resolve([]),
          transactionHistoryPresence: Promise.resolve({
            hasAnyTransactions: true,
          }),
          transactionKindFilterSummaries: Promise.resolve([]),
          transactionPage: Promise.resolve({
            currentPage: 1,
            items: [transaction],
            pageCount: 1,
            totalCount: 1,
          }),
          transactions: Promise.resolve([transaction]),
          valuationHistoryPresence: Promise.resolve({
            hasAnyValuationSnapshots: false,
          }),
          valuationPositionFilterSummaries: Promise.resolve([]),
          valuationSnapshotGroupPage: Promise.resolve({
            currentPage: 1,
            items: [],
            pageCount: 1,
            totalCount: 0,
          }),
          valuationSnapshots: Promise.resolve([]),
        }),
        profile: createProfile(),
      });

      expect(result.positions).toEqual([
        expect.objectContaining({
          holdingValue: expectedQuantity,
          id: 'position-1',
        }),
      ]);
      expect(result.positionMetrics).toEqual([
        expect.objectContaining({
          averageCost,
          portfolioPositionId: 'position-1',
        }),
      ]);
      expect(result.corporateActions).toEqual([action]);
    },
  );

  it('resolves header action data without waiting for full histories', async () => {
    const { loadAccountHeaderActionsServerData } =
      await import('./account-detail-server-data');

    await expect(
      loadAccountHeaderActionsServerData({
        dataLoaders: createTestLoaders({
          accountHistoryQuery: createHistoryQuery(),
          latestPositionValuations: neverResolvingPromise(),
          positionShells: Promise.resolve([createPosition()]),
          taxLots: neverResolvingPromise(),
          transactionHistoryPresence: Promise.resolve({
            hasAnyTransactions: true,
          }),
          transactionKindFilterSummaries: neverResolvingPromise(),
          transactionPage: neverResolvingPromise(),
          transactions: neverResolvingPromise(),
          valuationHistoryPresence: Promise.resolve({
            hasAnyValuationSnapshots: false,
          }),
          valuationPositionFilterSummaries: neverResolvingPromise(),
          valuationSnapshotGroupPage: neverResolvingPromise(),
          valuationSnapshots: neverResolvingPromise(),
        }),
      }),
    ).resolves.toEqual({
      earliestHistoricalDataDate: null,
      hasAnyTransactions: true,
      hasAnyValuationSnapshots: false,
      positionShells: [createPosition()],
    });
  });

  it('resolves account summary from a fresh aggregate without waiting for full histories', async () => {
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      cashBalance: '500.00',
      computedAt: new Date('2026-06-01T00:00:00.000Z'),
      latestCashBalance: '500.00',
      latestPositionValue: '11000.00',
      latestTotalValue: '11500.00',
      latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
      portfolioAccountId: 'account-1',
      taxTrackingSummary: null,
      unrealizedGainLossAmount: '1500.00',
      unrealizedGainLossRate: '0.1364',
      unrealizedGainTaxTrackingSummary: null,
    });

    const { loadAccountSummaryServerData } =
      await import('./account-detail-server-data');

    const summary = await loadAccountSummaryServerData({
      account: createAccount(),
      dataLoaders: createTestLoaders({
        accountHistoryQuery: createHistoryQuery(),
        latestPositionValuations: neverResolvingPromise(),
        positionShells: neverResolvingPromise(),
        taxLots: neverResolvingPromise(),
        transactionHistoryPresence: neverResolvingPromise(),
        transactionKindFilterSummaries: neverResolvingPromise(),
        transactionPage: neverResolvingPromise(),
        transactions: neverResolvingPromise(),
        valuationHistoryPresence: neverResolvingPromise(),
        valuationPositionFilterSummaries: neverResolvingPromise(),
        valuationSnapshotGroupPage: neverResolvingPromise(),
        valuationSnapshots: neverResolvingPromise(),
      }),
      profile: createProfile(),
    });

    expect(
      findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(summary.accountCashBalance).toBe('500.00');
    expect(summary.latestAccountValuation?.cashBalance).toBe('500.00');
    expect(summary.latestAccountValuation?.totalValue).toBe('11500.00');
    expect(summary.accountUnrealizedGainLoss?.amount).toBe('1500.00');
  });

  it('falls back to scoped account histories when no fresh aggregate is available', async () => {
    const { loadAccountSummaryServerData } =
      await import('./account-detail-server-data');

    const summary = await loadAccountSummaryServerData({
      account: createAccount(),
      dataLoaders: createTestLoaders({
        accountHistoryQuery: createHistoryQuery(),
        latestPositionValuations: neverResolvingPromise(),
        positionShells: Promise.resolve([createPosition()]),
        taxLots: Promise.resolve([]),
        transactionHistoryPresence: neverResolvingPromise(),
        transactionKindFilterSummaries: neverResolvingPromise(),
        transactionPage: neverResolvingPromise(),
        transactions: Promise.resolve([
          createTransaction({
            amount: '1000.00',
            id: 'deposit-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ]),
        valuationHistoryPresence: neverResolvingPromise(),
        valuationPositionFilterSummaries: neverResolvingPromise(),
        valuationSnapshotGroupPage: neverResolvingPromise(),
        valuationSnapshots: Promise.resolve([
          createValuationSnapshot({
            value: '1250.00',
            valuedAt: new Date('2026-06-01T00:00:00.000Z'),
          }),
        ]),
      }),
      profile: createProfile(),
    });

    expect(
      findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(summary.accountCashBalance).toBe('1000.00');
    expect(summary.latestAccountValuation?.totalValue).toBe('2250.00');
    expect(summary.latestAccountValuation?.positionValueTotal).toBe('1250.00');
  });

  it('falls back to histories when a fresh aggregate has inconsistent latest totals', async () => {
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      cashBalance: '0.00',
      computedAt: new Date('2026-06-07T00:00:00.000Z'),
      latestCashBalance: '0.00',
      latestPositionValue: '1058.84',
      latestTotalValue: '1558.84',
      latestValuedAt: new Date('2026-06-06T00:00:00.000Z'),
      portfolioAccountId: 'account-1',
      taxTrackingSummary: null,
      unrealizedGainLossAmount: null,
      unrealizedGainLossRate: null,
      unrealizedGainTaxTrackingSummary: null,
    });

    const { loadAccountSummaryServerData } =
      await import('./account-detail-server-data');

    const summary = await loadAccountSummaryServerData({
      account: createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        name: 'Assurance-vie',
      }),
      dataLoaders: createTestLoaders({
        accountHistoryQuery: createHistoryQuery(),
        latestPositionValuations: neverResolvingPromise(),
        positionShells: Promise.resolve([
          createPosition({
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            label: 'Fonds euros',
          }),
        ]),
        taxLots: Promise.resolve([]),
        transactionHistoryPresence: neverResolvingPromise(),
        transactionKindFilterSummaries: neverResolvingPromise(),
        transactionPage: neverResolvingPromise(),
        transactions: Promise.resolve([]),
        valuationHistoryPresence: neverResolvingPromise(),
        valuationPositionFilterSummaries: neverResolvingPromise(),
        valuationSnapshotGroupPage: neverResolvingPromise(),
        valuationSnapshots: Promise.resolve([
          createValuationSnapshot({
            positionAssetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            positionLabel: 'Fonds euros',
            value: '1058.84',
            valuedAt: new Date('2026-06-06T00:00:00.000Z'),
          }),
        ]),
      }),
      profile: createProfile(),
    });

    expect(summary.accountCashBalance).toBe('0.00');
    expect(summary.latestAccountValuation?.positionValueTotal).toBe('1058.84');
    expect(summary.latestAccountValuation?.totalValue).toBe('1058.84');
  });

  it('reconstructs aggregate summary valuation with current cash', async () => {
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      cashBalance: '0.00',
      computedAt: new Date('2026-06-10T00:00:00.000Z'),
      latestCashBalance: '0.00',
      latestPositionValue: '1058.84',
      latestTotalValue: '1058.84',
      latestValuedAt: new Date('2026-06-06T00:00:00.000Z'),
      portfolioAccountId: 'account-1',
      taxTrackingSummary: null,
      unrealizedGainLossAmount: null,
      unrealizedGainLossRate: null,
      unrealizedGainTaxTrackingSummary: null,
    });

    const { loadAccountSummaryServerData } =
      await import('./account-detail-server-data');

    const summary = await loadAccountSummaryServerData({
      account: createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        name: 'Assurance-vie',
      }),
      dataLoaders: createTestLoaders({
        accountHistoryQuery: createHistoryQuery(),
        latestPositionValuations: neverResolvingPromise(),
        positionShells: neverResolvingPromise(),
        taxLots: neverResolvingPromise(),
        transactionHistoryPresence: neverResolvingPromise(),
        transactionKindFilterSummaries: neverResolvingPromise(),
        transactionPage: neverResolvingPromise(),
        transactions: neverResolvingPromise(),
        valuationHistoryPresence: neverResolvingPromise(),
        valuationPositionFilterSummaries: neverResolvingPromise(),
        valuationSnapshotGroupPage: neverResolvingPromise(),
        valuationSnapshots: neverResolvingPromise(),
      }),
      profile: createProfile(),
    });

    expect(summary.accountCashBalance).toBe('0.00');
    expect(summary.latestAccountValuation).toMatchObject({
      cashBalance: '0.00',
      positionValueTotal: '1058.84',
      totalValue: '1058.84',
    });
  });

  it('resolves aggregate summary and analysis without starting full histories', async () => {
    const annualPerformance = createAnnualPerformance();
    const aggregateTimelinePoint = createSerializedAccountValuationPoint({
      cashBalance: '500.00',
      positionValueTotal: '11000.00',
      totalValue: '11500.00',
      valuedAt: '2026-05-31T00:00:00.000Z',
    });
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      annualPerformance,
      cashBalance: '500.00',
      computedAt: new Date('2026-06-01T00:00:00.000Z'),
      latestCashBalance: '500.00',
      latestPositionValue: '11000.00',
      latestTotalValue: '11500.00',
      latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
      portfolioAccountId: 'account-1',
      realizedGainLossAmount: null,
      realizedGainLossCostBasis: null,
      realizedGainLossDirectFees: null,
      realizedGainLossExcludedCount: 0,
      realizedGainLossSalesProceeds: null,
      realizedGainLossTransactionCount: 0,
      taxTrackingSummary: null,
      unrealizedGainLossAmount: '1500.00',
      unrealizedGainLossRate: '0.1364',
      unrealizedGainTaxTrackingSummary: null,
    });
    listUsablePrismaPortfolioAccountTimelineAggregateMock.mockResolvedValue([
      {
        computedAt: new Date('2026-06-01T00:00:00.000Z'),
        periodKey: '2026-05-31',
        value: aggregateTimelinePoint,
      },
    ]);
    getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock.mockResolvedValue(
      {
        count: 1,
        latestUpdatedAt: new Date('2026-05-30T00:00:00.000Z'),
      },
    );
    getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock.mockResolvedValue(
      {
        count: 4,
        latestUpdatedAt: new Date('2026-05-30T00:00:00.000Z'),
      },
    );
    getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock.mockResolvedValue(
      {
        count: 2,
        latestUpdatedAt: new Date('2026-05-31T00:00:00.000Z'),
      },
    );

    const {
      createAccountDetailServerDataLoaders,
      loadAccountAnalysisServerData,
      loadAccountSummaryServerData,
    } = await import('./account-detail-server-data');
    const account = createAccount();
    const profile = createProfile();
    const dataLoaders = createAccountDetailServerDataLoaders({
      account,
      accountHistoryQuery: createHistoryQuery(),
      profile,
    });

    const [summary, analysis] = await Promise.all([
      loadAccountSummaryServerData({ account, dataLoaders, profile }),
      loadAccountAnalysisServerData({
        account,
        dataLoaders,
        profileId: profile.id,
      }),
    ]);

    expect(summary.accountCashBalance).toBe('500.00');
    expect(summary.latestAccountValuation?.totalValue).toBe('11500.00');
    expect(analysis.accountValuationTimeline).toEqual([
      {
        ...aggregateTimelinePoint,
        valuedAt: new Date(aggregateTimelinePoint.valuedAt),
      },
    ]);
    expect(analysis.annualPerformanceRows).toEqual(annualPerformance.rows);
    expect(analysis.hasAnyValuationSnapshots).toBe(true);
    expect(
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
  });

  it('falls back when the aggregate timeline generation is older than the summary', async () => {
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      annualPerformance: createAnnualPerformance(),
      computedAt: new Date('2026-06-02T00:00:00.000Z'),
      latestCashBalance: '0.00',
      latestPositionValue: '1250.00',
      latestTotalValue: '1250.00',
      latestValuedAt: new Date('2026-06-01T00:00:00.000Z'),
      realizedGainLossAmount: null,
      realizedGainLossCostBasis: null,
      realizedGainLossDirectFees: null,
      realizedGainLossExcludedCount: 0,
      realizedGainLossSalesProceeds: null,
      realizedGainLossTransactionCount: 0,
    });
    listUsablePrismaPortfolioAccountTimelineAggregateMock.mockResolvedValue([
      {
        computedAt: new Date('2026-06-01T00:00:00.000Z'),
        periodKey: '2026-06-01',
        value: createSerializedAccountValuationPoint(),
      },
    ]);
    getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock.mockResolvedValue(
      {
        count: 1,
        latestUpdatedAt: new Date('2026-06-01T00:00:00.000Z'),
      },
    );
    getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock.mockResolvedValue(
      {
        count: 2,
        latestUpdatedAt: new Date('2026-06-01T00:00:00.000Z'),
      },
    );
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyValuationSnapshots: true },
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      createPosition(),
    ]);
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock.mockResolvedValue(
      [
        createValuationSnapshot({
          id: 'valuation-start',
          value: '1000.00',
          valuedAt: new Date('2026-05-01T00:00:00.000Z'),
        }),
        createValuationSnapshot({
          id: 'valuation-latest',
          value: '1250.00',
          valuedAt: new Date('2026-06-01T00:00:00.000Z'),
        }),
      ],
    );

    const {
      createAccountDetailServerDataLoaders,
      loadAccountAnalysisServerData,
    } = await import('./account-detail-server-data');
    const account = createAccount();
    const dataLoaders = createAccountDetailServerDataLoaders({
      account,
      accountHistoryQuery: createHistoryQuery(),
      profile: createProfile(),
    });

    const analysis = await loadAccountAnalysisServerData({
      account,
      dataLoaders,
      profileId: 'profile-1',
    });

    expect(analysis.accountValuationTimeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          totalValue: '1000.00',
          valuedAt: new Date('2026-05-01T00:00:00.000Z'),
        }),
      ]),
    );
    expect(
      listPrismaPortfolioCorporateActionsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
  });

  it('runs the historical analysis fallback when the aggregate timeline is missing', async () => {
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      annualPerformance: createAnnualPerformance(),
      latestCashBalance: '0.00',
      latestPositionValue: '1250.00',
      latestTotalValue: '1250.00',
      latestValuedAt: new Date('2026-06-01T00:00:00.000Z'),
      realizedGainLossExcludedCount: 0,
      realizedGainLossTransactionCount: 0,
    });
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyValuationSnapshots: true },
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      createPosition(),
    ]);
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock.mockResolvedValue(
      [createValuationSnapshot()],
    );

    const {
      createAccountDetailServerDataLoaders,
      loadAccountAnalysisServerData,
    } = await import('./account-detail-server-data');
    const account = createAccount();
    const dataLoaders = createAccountDetailServerDataLoaders({
      account,
      accountHistoryQuery: createHistoryQuery(),
      profile: createProfile(),
    });

    const analysis = await loadAccountAnalysisServerData({
      account,
      dataLoaders,
      profileId: 'profile-1',
    });

    expect(analysis.accountValuationTimeline).toEqual([
      expect.objectContaining({ totalValue: '1250.00' }),
    ]);
    expect(
      listPrismaPortfolioCorporateActionsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
    ).toHaveBeenCalledTimes(1);
  });

  it.each(['transactions', 'valuations'])(
    'keeps the safe chart fallback when %s calculation rows are incomplete',
    async (kind) => {
      const freshness =
        kind === 'transactions'
          ? getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock
          : getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock;
      freshness.mockResolvedValue({
        count: 20001,
        latestUpdatedAt: new Date('2026-08-01'),
      });
      const { loadAccountAnalysisServerData } =
        await import('./account-detail-server-data');
      const account = createAccount();
      const analysis = await loadAccountAnalysisServerData({
        account,
        profileId: 'profile-1',
        dataLoaders: createTestLoaders({
          accountHistoryQuery: createHistoryQuery(),
          positionShells: Promise.resolve([]),
          taxLots: Promise.resolve([]),
          latestPositionValuations: Promise.resolve([]),
          transactions: Promise.resolve([]),
          valuationSnapshots: Promise.resolve([]),
          transactionHistoryPresence: Promise.resolve({
            hasAnyTransactions: true,
          }),
          valuationHistoryPresence: Promise.resolve({
            hasAnyValuationSnapshots: true,
          }),
          transactionKindFilterSummaries: Promise.resolve([]),
          valuationPositionFilterSummaries: Promise.resolve([]),
          transactionPage: Promise.resolve({
            currentPage: 1,
            items: [],
            pageCount: 1,
            totalCount: 0,
          }),
          valuationSnapshotGroupPage: Promise.resolve({
            currentPage: 1,
            items: [],
            pageCount: 1,
            totalCount: 0,
          }),
        }),
      });
      // Recovered [] inputs must not suppress the aggregate-first chart action.
      expect(analysis.accountValuationTimeline).toBeUndefined();
    },
  );

  it('prefers materialized account annual performance rows for analysis data', async () => {
    const annualPerformance = createAnnualPerformance();

    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      annualPerformance,
    });

    const { loadAccountAnalysisServerData } =
      await import('./account-detail-server-data');

    const analysis = await loadAccountAnalysisServerData({
      account: createAccount(),
      dataLoaders: createTestLoaders({
        accountHistoryQuery: createHistoryQuery(),
        latestPositionValuations: Promise.resolve([]),
        positionShells: Promise.resolve([createPosition()]),
        taxLots: Promise.resolve([]),
        transactionHistoryPresence: Promise.resolve({
          hasAnyTransactions: false,
        }),
        transactionKindFilterSummaries: Promise.resolve([]),
        transactionPage: Promise.resolve({
          currentPage: 1,
          items: [],
          pageCount: 1,
          totalCount: 0,
        }),
        transactions: Promise.resolve([]),
        valuationHistoryPresence: Promise.resolve({
          hasAnyValuationSnapshots: true,
        }),
        valuationPositionFilterSummaries: Promise.resolve([]),
        valuationSnapshotGroupPage: Promise.resolve({
          currentPage: 1,
          items: [],
          pageCount: 1,
          totalCount: 0,
        }),
        valuationSnapshots: Promise.resolve([]),
      }),
      profileId: 'profile-1',
    });

    expect(
      findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(analysis.annualPerformanceRows).toEqual(annualPerformance.rows);
    expect(analysis.accountValuationTimeline).toEqual([]);
  });

  it('recomputes account annual performance when materialized rows miss net cash contributions', async () => {
    const annualPerformance = createAnnualPerformance();

    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      annualPerformance: {
        ...annualPerformance,
        rows: annualPerformance.rows.map((row) => ({
          endValue: row.endValue,
          endValuedAt: row.endValuedAt,
          gainLossAmount: '999.00',
          label: row.label,
          method: row.method,
          performanceNeutralizedFlowsAmount:
            row.performanceNeutralizedFlowsAmount,
          performanceRate: row.performanceRate,
          startValue: row.startValue,
          startValuedAt: row.startValuedAt,
          status: row.status,
          usesCarriedEndValue: row.usesCarriedEndValue,
          usesCarriedStartValue: row.usesCarriedStartValue,
          year: row.year,
        })),
      },
    });

    const { loadAccountAnalysisServerData } =
      await import('./account-detail-server-data');

    const analysis = await loadAccountAnalysisServerData({
      account: createAccount(),
      dataLoaders: createTestLoaders({
        accountHistoryQuery: createHistoryQuery(),
        latestPositionValuations: Promise.resolve([]),
        positionShells: Promise.resolve([createPosition()]),
        taxLots: Promise.resolve([]),
        transactionHistoryPresence: Promise.resolve({
          hasAnyTransactions: false,
        }),
        transactionKindFilterSummaries: Promise.resolve([]),
        transactionPage: Promise.resolve({
          currentPage: 1,
          items: [],
          pageCount: 1,
          totalCount: 0,
        }),
        transactions: Promise.resolve([]),
        valuationHistoryPresence: Promise.resolve({
          hasAnyValuationSnapshots: true,
        }),
        valuationPositionFilterSummaries: Promise.resolve([]),
        valuationSnapshotGroupPage: Promise.resolve({
          currentPage: 1,
          items: [],
          pageCount: 1,
          totalCount: 0,
        }),
        valuationSnapshots: Promise.resolve([
          createValuationSnapshot({
            id: 'start',
            valuedAt: new Date('2026-01-01T00:00:00.000Z'),
            value: '1000.00',
          }),
          createValuationSnapshot({
            id: 'end',
            valuedAt: new Date('2026-06-01T00:00:00.000Z'),
            value: '1100.00',
          }),
        ]),
      }),
      profileId: 'profile-1',
    });

    expect(analysis.accountValuationTimeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
          totalValue: '1000.00',
        }),
        expect.objectContaining({
          valuedAt: new Date('2026-06-01T00:00:00.000Z'),
          totalValue: '1100.00',
        }),
      ]),
    );
    expect(analysis.annualPerformanceRows).toEqual([
      expect.objectContaining({
        gainLossAmount: '100.00',
        netCashContributionsAmount: '0.00',
        performanceNeutralizedFlowsAmount: '0.00',
        year: 2026,
      }),
    ]);
  });
});

function expectAccountDetailRepositoryCallCounts(
  expected: Partial<Record<AccountDetailRepositoryName, number>>,
) {
  for (const name of Object.keys(
    accountDetailRepositoryMocks,
  ) as AccountDetailRepositoryName[]) {
    expect(accountDetailRepositoryMocks[name]).toHaveBeenCalledTimes(
      expected[name] ?? 0,
    );
  }
}

function createAccount(
  overrides: Partial<PortfolioAccountDetail> = {},
): PortfolioAccountDetail {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

type AccountDetailLoaderMethodName = Exclude<
  keyof AccountDetailServerDataLoaders,
  'accountHistoryQuery'
>;

type AccountDetailServerDataLoaderOverrides = Pick<
  AccountDetailServerDataLoaders,
  'accountHistoryQuery'
> &
  Partial<{
    [Key in AccountDetailLoaderMethodName]: ReturnType<
      AccountDetailServerDataLoaders[Key]
    >;
  }>;

function createTestLoaders(
  input: AccountDetailServerDataLoaderOverrides,
): AccountDetailServerDataLoaders {
  return {
    accountAggregate: () =>
      (input.accountAggregate ??
        findUsablePrismaPortfolioAccountAnalyticsAggregateMock({
          portfolioAccountId: 'account-1',
          profileId: 'profile-1',
        })) as ReturnType<AccountDetailServerDataLoaders['accountAggregate']>,
    accountHistoryQuery: input.accountHistoryQuery,
    corporateActions: () => input.corporateActions ?? Promise.resolve([]),
    earliestHistoricalDataDate: () =>
      input.earliestHistoricalDataDate ?? Promise.resolve(null),
    latestPositionValuations: () =>
      input.latestPositionValuations ?? Promise.resolve([]),
    onboardingTransactions: () =>
      input.onboardingTransactions ?? Promise.resolve([]),
    positionFreshness: () =>
      input.positionFreshness ??
      getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock({
        accountId: 'account-1',
        profileId: 'profile-1',
      }),
    positionShells: () => input.positionShells ?? Promise.resolve([]),
    taxLots: () => input.taxLots ?? Promise.resolve([]),
    transactionHistoryPresence: () =>
      input.transactionHistoryPresence ??
      Promise.resolve({ hasAnyTransactions: false }),
    transactionKindFilterSummaries: () =>
      input.transactionKindFilterSummaries ?? Promise.resolve([]),
    transactionPage: () =>
      input.transactionPage ??
      Promise.resolve({
        currentPage: 1,
        items: [],
        pageCount: 1,
        totalCount: 0,
      }),
    transactionFreshness: () =>
      input.transactionFreshness ??
      getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock({
        accountId: 'account-1',
        profileId: 'profile-1',
      }),
    transactions: () => input.transactions ?? Promise.resolve([]),
    valuationHistoryPresence: () =>
      input.valuationHistoryPresence ??
      Promise.resolve({ hasAnyValuationSnapshots: false }),
    valuationPositionFilterSummaries: () =>
      input.valuationPositionFilterSummaries ?? Promise.resolve([]),
    valuationSnapshotGroupPage: () =>
      input.valuationSnapshotGroupPage ??
      Promise.resolve({
        currentPage: 1,
        items: [],
        pageCount: 1,
        totalCount: 0,
      }),
    valuationFreshness: () =>
      input.valuationFreshness ??
      getPrismaPortfolioValuationFreshnessByAccountIdForProfileMock({
        accountId: 'account-1',
        profileId: 'profile-1',
      }),
    valuationSnapshots: () => input.valuationSnapshots ?? Promise.resolve([]),
  };
}

function createHistoryQuery() {
  return {
    transactions: {
      currentPage: 2,
      filters: {
        endDate: '2026-12-31',
        optionValue: 'BUY',
        query: 'air liquide',
        startDate: '2026-01-01',
      },
    },
    valuations: {
      currentPage: 3,
      filters: {
        endDate: '2026-10-31',
        optionValue: 'position-1',
        query: 'cw8',
        startDate: '2026-03-01',
      },
    },
  };
}

function createLoaderInput() {
  return {
    account: createAccount(),
    accountHistoryQuery: createHistoryQuery(),
    profile: createProfile(),
  };
}

function createProfile(): ProfileSummary {
  return {
    displayName: null,
    id: 'profile-1',
    taxCapitalLossCarryforwardAmount: null,
    taxCapitalLossCarryforwards: [],
    taxCapitalLossCarryforwardTaxYear: null,
    taxHouseholdStatus: null,
    taxMarginalIncomeRate: null,
  };
}

function createAnnualPerformance() {
  return {
    method: 'MODIFIED_DIETZ',
    rows: [
      {
        endValue: '1100.00',
        endValuedAt: '2026-12-31T00:00:00.000Z',
        gainLossAmount: '100.00',
        label: '2026',
        method: 'MODIFIED_DIETZ',
        netCashContributionsAmount: '0.00',
        performanceNeutralizedFlowsAmount: '0.00',
        performanceRate: 0.1,
        startValue: '1000.00',
        startValuedAt: '2026-01-01T00:00:00.000Z',
        status: 'complete',
        usesCarriedEndValue: false,
        usesCarriedStartValue: false,
        year: 2026,
      },
    ],
  };
}

function createSerializedAccountValuationPoint(
  overrides: Partial<{
    cashBalance: string;
    positionValueTotal: string;
    totalValue: string;
    valuedAt: string;
  }> = {},
) {
  return {
    cashBalance: '0.00',
    positionValueTotal: '1250.00',
    positions: [
      {
        portfolioPositionId: 'position-1',
        positionLabel: 'Air Liquide',
        positionSymbol: 'AI',
        value: '1250.00',
      },
    ],
    totalValue: '1250.00',
    valuationCoverage: {
      expectedPositionIds: ['position-1'],
      isComplete: true,
      totalPositionsCount: 1,
      valuedPositionsCount: 1,
    },
    valuedAt: '2026-06-01T00:00:00.000Z',
    ...overrides,
  };
}

function createPosition(
  overrides: Partial<PortfolioPositionSummary> = {},
): PortfolioPositionSummary {
  return {
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: 'position-1',
    isin: null,
    label: 'Air Liquide',
    symbol: 'AI',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary> = {},
): PortfolioTransactionSummary {
  return {
    amount: '1000.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    feeAmount: null,
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    portfolioPositionId: null,
    quantity: null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createValuationSnapshot(
  overrides: Partial<PortfolioValuationSnapshotSummary> = {},
): PortfolioValuationSnapshotSummary {
  return {
    createdAt: new Date('2026-06-01T00:00:00.000Z'),
    id: 'valuation-1',
    portfolioPositionId: 'position-1',
    positionAssetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    positionLabel: 'Air Liquide',
    positionSymbol: 'AI',
    source: PORTFOLIO_VALUATION_SOURCES.manual,
    updatedAt: new Date('2026-06-01T00:00:00.000Z'),
    valuedAt: new Date('2026-06-01T00:00:00.000Z'),
    value: '1250.00',
    ...overrides,
  };
}

function createCorporateAction(
  overrides: Partial<PortfolioCorporateActionSummary> = {},
): PortfolioCorporateActionSummary {
  const effectiveAt = new Date('2026-02-01T00:00:00.000Z');
  return {
    createdAt: effectiveAt,
    description: null,
    effectiveAt,
    externalId: null,
    id: 'action-1',
    intradayOrder: 0,
    kind: 'SPLIT',
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-1',
    positionLabel: 'Air Liquide',
    positionSymbol: 'AI',
    ratioDenominator: 1,
    ratioNumerator: 2,
    resultingQuantity: '20.00000000',
    resultingQuantitySource: 'CALCULATED',
    source: 'MANUAL',
    updatedAt: effectiveAt,
    ...overrides,
  };
}

function neverResolvingPromise<T>() {
  return new Promise<T>(() => undefined);
}

function createDeferredPromise<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve;
  });

  return { promise, resolve };
}
