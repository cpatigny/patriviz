import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { ProfileSummary } from '@/lib/auth/profile';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

const listPrismaPortfolioPositionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const getPrismaPortfolioPositionFreshnessByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown>>();
const getPrismaPortfolioTransactionFreshnessByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock =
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
  jest.fn<(input: unknown) => Promise<unknown>>();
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
const findPrismaEarliestPortfolioAccountHistoricalDataDateMock =
  jest.fn<(input: unknown) => Promise<Date | null>>();

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-repository', () => ({
  findUsablePrismaPortfolioAccountAnalyticsAggregate:
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaEarliestPortfolioAccountHistoricalDataDate:
    findPrismaEarliestPortfolioAccountHistoricalDataDateMock,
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

describe('account detail server data split loaders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
    findPrismaEarliestPortfolioAccountHistoricalDataDateMock.mockResolvedValue(
      null,
    );
  });

  it('starts account detail queries as shared section promises', async () => {
    const { loadAccountDetailServerDataPromises } =
      await import('./account-detail-server-data');

    const promises = loadAccountDetailServerDataPromises({
      account: createAccount(),
      accountHistoryQuery: createHistoryQuery(),
      profile: createProfile(),
    });

    expect(promises.positionShells).toBeInstanceOf(Promise);
    expect(promises.transactions).toBeInstanceOf(Promise);
    expect(promises.valuationSnapshots).toBeInstanceOf(Promise);
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(
      findPrismaEarliestPortfolioAccountHistoricalDataDateMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
    });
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
    expect(
      listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      currentPage: 3,
      filters: {
        endDate: '2026-10-31',
        positionId: 'position-1',
        query: 'cw8',
        startDate: '2026-03-01',
      },
      pageSize: 3,
      profileId: 'profile-1',
    });
  });

  it('resolves header action data without waiting for full histories', async () => {
    const { loadAccountHeaderActionsServerData } =
      await import('./account-detail-server-data');

    await expect(
      loadAccountHeaderActionsServerData({
        dataPromises: {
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
        },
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
      dataPromises: {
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
      },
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
      dataPromises: {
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
      },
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
      dataPromises: {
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
      },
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
      dataPromises: {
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
      },
      profile: createProfile(),
    });

    expect(summary.accountCashBalance).toBe('0.00');
    expect(summary.latestAccountValuation).toMatchObject({
      cashBalance: '0.00',
      positionValueTotal: '1058.84',
      totalValue: '1058.84',
    });
  });

  it('prefers materialized account annual performance rows for analysis data', async () => {
    const annualPerformance = createAnnualPerformance();

    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      annualPerformance,
    });

    const { loadAccountAnalysisServerData } =
      await import('./account-detail-server-data');

    const analysis = await loadAccountAnalysisServerData({
      account: createAccount(),
      dataPromises: {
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
      },
      profileId: 'profile-1',
    });

    expect(
      findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(analysis.annualPerformanceRows).toEqual(annualPerformance.rows);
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
      dataPromises: {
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
      },
      profileId: 'profile-1',
    });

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

function neverResolvingPromise<T>() {
  return new Promise<T>(() => undefined);
}
