/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type AsyncMock<TResult> = jest.MockedFunction<() => Promise<TResult>>;

const requireCurrentProfileMock = jest.fn() as AsyncMock<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
}>;
const findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock =
  jest.fn() as jest.MockedFunction<
    (
      profileId: string,
      accountId: string,
    ) => Promise<{ id: string; kind: string } | null>
  >;
const listPrismaPortfolioPositionsByAccountIdForProfileMock =
  jest.fn() as jest.MockedFunction<
    (profileId: string, accountId: string) => Promise<unknown[]>
  >;
const listPrismaPortfolioCorporateActionsByAccountIdForProfileMock =
  jest.fn() as jest.MockedFunction<
    (profileId: string, accountId: string) => Promise<unknown[]>
  >;
const listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock =
  jest.fn() as jest.MockedFunction<
    (profileId: string, accountId: string) => Promise<unknown[]>
  >;
const listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock =
  jest.fn() as jest.MockedFunction<
    (profileId: string, accountId: string) => Promise<unknown[]>
  >;
const findUsablePrismaPortfolioAccountAnalyticsAggregateMock =
  jest.fn() as jest.MockedFunction<
    (input: {
      portfolioAccountId: string;
      profileId: string;
    }) => Promise<unknown>
  >;
const listUsablePrismaPortfolioAccountTimelineAggregateMock =
  jest.fn() as jest.MockedFunction<(input: unknown) => Promise<unknown[]>>;
const buildAccountDetailPerformanceDataMock = jest.fn() as jest.MockedFunction<
  (input: unknown) => {
    accountValuationTimeline: unknown[];
  }
>;
const buildAccountDetailInvestmentValueTimelineMock =
  jest.fn() as jest.MockedFunction<(input: unknown) => unknown[]>;
const readCacheMock =
  jest.fn<
    (
      input: unknown,
    ) => Promise<{ hit: false; value: null } | { hit: true; value: unknown }>
  >();
const writeCacheMock = jest.fn<(input: unknown) => Promise<boolean>>();
const readThroughCacheMock = jest.fn(
  async (input: {
    load: () => Promise<unknown>;
    name: string;
    parts: readonly string[];
    schema: unknown;
    scope: string;
    ttlSeconds: number;
  }) => {
    const cachedData = await readCacheMock(input);

    if (cachedData.hit) {
      return cachedData.value;
    }

    const value = await input.load();

    await writeCacheMock({
      name: input.name,
      parts: input.parts,
      schema: input.schema,
      scope: input.scope,
      ttlSeconds: input.ttlSeconds,
      value,
    });

    return value;
  },
);

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/cache/cache-runtime', () => ({
  readCache: readCacheMock,
  readThroughCache: readThroughCacheMock,
  writeCache: writeCacheMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfileIncludingArchived:
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock,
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

jest.mock('@/lib/portfolio/portfolio-corporate-action-repository', () => ({
  listPrismaPortfolioCorporateActionsByAccountIdForProfile:
    listPrismaPortfolioCorporateActionsByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  listPrismaPortfolioCalculationTransactionsByAccountIdForProfile:
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile:
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
}));

jest.mock('../_services/account-detail-performance-data', () => ({
  buildAccountDetailInvestmentValueTimeline:
    buildAccountDetailInvestmentValueTimelineMock,
  buildAccountDetailPerformanceData: buildAccountDetailPerformanceDataMock,
}));

describe('account chart actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    readCacheMock.mockResolvedValue({ hit: false, value: null });
    writeCacheMock.mockResolvedValue(true);
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      {
        id: 'account-1',
        kind: 'PEA',
      },
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      { id: 'position-1' },
    ]);
    listPrismaPortfolioCorporateActionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [{ id: 'transaction-1' }],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock.mockResolvedValue(
      [{ id: 'valuation-1' }],
    );
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue(
      null,
    );
    listUsablePrismaPortfolioAccountTimelineAggregateMock.mockResolvedValue([]);
    buildAccountDetailPerformanceDataMock.mockReturnValue({
      accountValuationTimeline: [{ valuedAt: new Date('2026-01-01') }],
    });
    buildAccountDetailInvestmentValueTimelineMock.mockReturnValue([
      { valuedAt: new Date('2026-01-01') },
    ]);
  });

  it('loads chart data for an account owned by the current profile', async () => {
    const { loadAccountValuationChartDataAction } =
      await import('./account-chart-actions');

    await expect(
      loadAccountValuationChartDataAction('account-1'),
    ).resolves.toEqual({
      data: {
        accountValuationTimeline: [{ valuedAt: new Date('2026-01-01') }],
      },
      status: 'success',
    });
    expect(
      findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock,
    ).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(buildAccountDetailPerformanceDataMock).toHaveBeenCalledWith({
      accountKind: 'PEA',
      corporateActions: [],
      positions: [{ id: 'position-1' }],
      transactions: [{ id: 'transaction-1' }],
      valuationSnapshots: [{ id: 'valuation-1' }],
    });
    expect(writeCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'valuation-timeline',
        scope: 'account',
        ttlSeconds: 60,
        value: {
          accountValuationTimeline: [{ valuedAt: new Date('2026-01-01') }],
        },
      }),
    );
  });

  it('loads deferred investment-value chart data for an owned account', async () => {
    const { loadAccountInvestmentValueChartDataAction } =
      await import('./account-chart-actions');

    await expect(
      loadAccountInvestmentValueChartDataAction('account-1'),
    ).resolves.toEqual({
      data: {
        investmentValueTimeline: [{ valuedAt: new Date('2026-01-01') }],
      },
      status: 'success',
    });
    expect(buildAccountDetailInvestmentValueTimelineMock).toHaveBeenCalledWith({
      accountKind: 'PEA',
      corporateActions: [],
      positions: [{ id: 'position-1' }],
      transactions: [{ id: 'transaction-1' }],
      valuationSnapshots: [{ id: 'valuation-1' }],
    });
    expect(writeCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'investment-value-timeline',
        scope: 'account',
        ttlSeconds: 60,
        value: {
          investmentValueTimeline: [{ valuedAt: new Date('2026-01-01') }],
        },
      }),
    );
  });

  it('loads account valuation charts from materialized timelines without full histories', async () => {
    findUsablePrismaPortfolioAccountAnalyticsAggregateMock.mockResolvedValue({
      id: 'aggregate-1',
    });
    listUsablePrismaPortfolioAccountTimelineAggregateMock.mockResolvedValue([
      {
        periodKey: '2026-01-01',
        value: {
          cashBalance: '0.00',
          positionValueTotal: '1000.00',
          positions: [],
          totalValue: '1000.00',
          valuationCoverage: {
            isComplete: true,
            totalPositionsCount: 0,
            valuedPositionsCount: 0,
          },
          valuedAt: '2026-01-01T00:00:00.000Z',
        },
      },
    ]);
    const { loadAccountValuationChartDataAction } =
      await import('./account-chart-actions');

    await expect(
      loadAccountValuationChartDataAction('account-1'),
    ).resolves.toMatchObject({
      data: {
        accountValuationTimeline: [
          {
            totalValue: '1000.00',
            valuedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ],
      },
      status: 'success',
    });
    expect(
      findUsablePrismaPortfolioAccountAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
  });

  it('returns cached valuation chart data after the account access check', async () => {
    readCacheMock.mockResolvedValueOnce({
      hit: true,
      value: {
        accountValuationTimeline: [{ valuedAt: new Date('2026-02-01') }],
      },
    });
    const { loadAccountValuationChartDataAction } =
      await import('./account-chart-actions');

    await expect(
      loadAccountValuationChartDataAction('account-1'),
    ).resolves.toEqual({
      data: {
        accountValuationTimeline: [{ valuedAt: new Date('2026-02-01') }],
      },
      status: 'success',
    });
    expect(
      findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock,
    ).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(buildAccountDetailPerformanceDataMock).not.toHaveBeenCalled();
    expect(writeCacheMock).not.toHaveBeenCalled();
  });

  it('does not load chart rows for an inaccessible account', async () => {
    const { loadAccountValuationChartDataAction } =
      await import('./account-chart-actions');
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValueOnce(
      null,
    );

    await expect(
      loadAccountValuationChartDataAction('other-account'),
    ).resolves.toEqual({
      message: "Ce compte n'est plus accessible.",
      status: 'error',
    });
    expect(
      listPrismaPortfolioPositionsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
  });
});
