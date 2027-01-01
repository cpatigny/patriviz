import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { ProfileSummary } from '@/lib/auth/profile';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';

const listPrismaActivePortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationTransactionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock =
  jest.fn<
    (input: { from: Date; profileId: string; to: Date }) => Promise<unknown[]>
  >();
const listPrismaPortfolioTransactionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioPositionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioTaxLotsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const findUsablePrismaPortfolioProfileAnalyticsAggregateMock =
  jest.fn<(input: { profileId: string }) => Promise<unknown>>();
const listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock =
  jest.fn<(input: { profileId: string }) => Promise<unknown>>();
const listUsablePrismaPortfolioProfileTimelineAggregateMock =
  jest.fn<(input: { kind: string; profileId: string }) => Promise<unknown[]>>();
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

jest.mock('@/lib/cache/cache-runtime', () => ({
  readCache: readCacheMock,
  readThroughCache: readThroughCacheMock,
  writeCache: writeCacheMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  listPrismaActivePortfolioAccountsByProfileId:
    listPrismaActivePortfolioAccountsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-repository', () => ({
  findUsablePrismaPortfolioProfileAnalyticsAggregate:
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock,
  listPrismaActivePortfolioAccountAnalyticsAggregateCoverage:
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock,
}));

jest.mock(
  '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository',
  () => ({
    listUsablePrismaPortfolioProfileTimelineAggregate:
      listUsablePrismaPortfolioProfileTimelineAggregateMock,
  }),
);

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
  listPrismaPortfolioDashboardPeriodTransactionsByProfileId:
    listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock,
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId:
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
  listPrismaPortfolioTransactionsByProfileId:
    listPrismaPortfolioTransactionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  listPrismaLatestActivePortfolioAccountValuationsByProfileId:
    listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock,
  listPrismaLatestActivePortfolioPositionValuationsByProfileId:
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId:
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByProfileId:
    listPrismaPortfolioTaxLotsByProfileIdMock,
}));

describe('dashboard server data split loaders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    readCacheMock.mockResolvedValue({ hit: false, value: null });
    writeCacheMock.mockResolvedValue(true);
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioTransactionsByProfileIdMock.mockResolvedValue([]);
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioTaxLotsByProfileIdMock.mockResolvedValue([]);
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      null,
    );
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: [],
        aggregates: [],
      },
    );
    listUsablePrismaPortfolioProfileTimelineAggregateMock.mockResolvedValue([]);
  });

  it('loads activity totals from account-scoped transaction aggregates', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
      createAccount('account-cto', 'CTO Income', 'BROKERAGE'),
      createAccount('account-empty', 'Livret dormant', 'LIVRET_A'),
    ]);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [
        createAggregate('account-pea', {
          dividendsTotal: '125.50',
          feesTotal: '-12.00',
          incomeTotal: '175.50',
          netCashContributions: '1000.00',
          otherIncomeTotal: '50.00',
        }),
        createAggregate('account-cto', {
          couponsTotal: '20.00',
          distributionsTotal: '35.00',
          feesTotal: '-5.00',
          incomeTotal: '55.00',
          netCashContributions: '-250.00',
        }),
      ],
    );

    const { loadDashboardActivityServerData } =
      await import('./dashboard-server-data');

    const activityData = await loadDashboardActivityServerData(createProfile());

    expect(
      listPrismaActivePortfolioAccountsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      listPrismaPortfolioCalculationTransactionsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(activityData.incomeAndFees).toEqual({
      couponsTotal: '20.00',
      distributionsTotal: '35.00',
      dividendsTotal: '125.50',
      feesTotal: '-17.00',
      incomeTotal: '230.50',
      otherIncomeTotal: '50.00',
    });
    expect(activityData.netCashContributions).toBe('750.00');
    expect(activityData.incomeBreakdown).toEqual([
      {
        accountId: 'account-pea',
        accountName: 'PEA Core',
        secondaryLabel: 'PEA',
        value: '175.50',
      },
      {
        accountId: 'account-cto',
        accountName: 'CTO Income',
        secondaryLabel: 'CTO',
        value: '55.00',
      },
    ]);
    expect(activityData.netCashContributionBreakdown).toEqual([
      {
        accountId: 'account-pea',
        accountName: 'PEA Core',
        secondaryLabel: 'PEA',
        value: '1000.00',
      },
      {
        accountId: 'account-cto',
        accountName: 'CTO Income',
        secondaryLabel: 'CTO',
        value: '-250.00',
      },
    ]);
    expect(writeCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'activity',
        scope: 'dashboard',
        ttlSeconds: 60,
        value: activityData,
      }),
    );
  });

  it('returns cached activity totals without loading dashboard repositories', async () => {
    const cachedActivityData = {
      incomeAndFees: {
        couponsTotal: '0.00',
        distributionsTotal: '0.00',
        dividendsTotal: '0.00',
        feesTotal: '0.00',
        incomeTotal: '0.00',
        otherIncomeTotal: '0.00',
      },
      incomeBreakdown: [],
      netCashContributionBreakdown: [],
      netCashContributions: '0.00',
    };
    readCacheMock.mockResolvedValueOnce({
      hit: true,
      value: cachedActivityData,
    });

    const { loadDashboardActivityServerData } =
      await import('./dashboard-server-data');

    await expect(
      loadDashboardActivityServerData(createProfile()),
    ).resolves.toEqual(cachedActivityData);
    expect(
      listPrismaActivePortfolioAccountsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(writeCacheMock).not.toHaveBeenCalled();
  });

  it('loads KPI summaries from fresh analytics aggregates without full histories', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
    ]);
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({
        computedAt: new Date('2026-06-01T00:00:00.000Z'),
        latestPositionValue: '11000.00',
        latestTotalValue: '11500.00',
        latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
        unrealizedGainLossAmount: '1500.00',
        unrealizedGainLossRate: '0.1364',
      }),
    );
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: ['account-pea'],
        aggregates: [
          createAnalyticsAggregate({
            cashBalance: '500.00',
            latestPositionValue: '11000.00',
            latestTotalValue: '11500.00',
            latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
            portfolioAccountId: 'account-pea',
            unrealizedGainLossAmount: '1500.00',
            unrealizedGainLossRate: '0.1364',
          }),
        ],
      },
    );

    const { loadDashboardKpiServerData } =
      await import('./dashboard-server-data');

    const kpiData = await loadDashboardKpiServerData(createProfile());

    expect(
      findUsablePrismaPortfolioProfileAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({ profileId: 'profile-1' });
    expect(
      listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock,
    ).toHaveBeenCalledWith({ profileId: 'profile-1' });
    expect(
      listPrismaPortfolioCalculationTransactionsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(listPrismaPortfolioTaxLotsByProfileIdMock).not.toHaveBeenCalled();
    expect(kpiData.currentWealth?.totalValue).toBe('11500.00');
    expect(kpiData.cashBalanceBreakdown).toEqual([
      {
        accountId: 'account-pea',
        accountName: 'PEA Core',
        secondaryLabel: 'PEA',
        value: '500.00',
      },
    ]);
    expect(kpiData.unrealizedGainLoss?.amount).toBe('1500.00');
    expect(kpiData.unrealizedGainLoss?.rate).toBe(0.1364);
  });

  it('keeps KPI unrealized gain rate empty when aggregate cost basis is zero', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
    ]);
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({
        latestPositionValue: '36738.14',
        latestTotalValue: '36738.14',
        latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
        unrealizedGainLossAmount: '36738.14',
        unrealizedGainLossRate: null,
      }),
    );
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: ['account-pea'],
        aggregates: [
          createAnalyticsAggregate({
            latestPositionValue: '36738.14',
            latestTotalValue: '36738.14',
            latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
            portfolioAccountId: 'account-pea',
            unrealizedGainLossAmount: '36738.14',
            unrealizedGainLossRate: null,
          }),
        ],
      },
    );

    const { loadDashboardKpiServerData } =
      await import('./dashboard-server-data');

    const kpiData = await loadDashboardKpiServerData(createProfile());

    expect(kpiData.unrealizedGainLoss?.amount).toBe('36738.14');
    expect(kpiData.unrealizedGainLoss?.rate).toBeNull();
  });

  it('derives KPI unrealized gain rate from aggregate value and gain when possible', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
    ]);
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({
        latestPositionValue: '12500.00',
        latestTotalValue: '12500.00',
        latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
        unrealizedGainLossAmount: '2500.00',
        unrealizedGainLossRate: null,
      }),
    );
    listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock.mockResolvedValue(
      {
        activeAccountIds: ['account-pea'],
        aggregates: [
          createAnalyticsAggregate({
            latestPositionValue: '12500.00',
            latestTotalValue: '12500.00',
            latestValuedAt: new Date('2026-05-31T00:00:00.000Z'),
            portfolioAccountId: 'account-pea',
            unrealizedGainLossAmount: '2500.00',
            unrealizedGainLossRate: null,
          }),
        ],
      },
    );

    const { loadDashboardKpiServerData } =
      await import('./dashboard-server-data');

    const kpiData = await loadDashboardKpiServerData(createProfile());

    expect(kpiData.unrealizedGainLoss?.amount).toBe('2500.00');
    expect(kpiData.unrealizedGainLoss?.rate).toBe(0.25);
  });

  it('keeps sale proceeds in the fallback when the sold ETF is archived', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA', 'PEA'),
    ]);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [
        createAggregate('account-pea', {
          cashBalance: '1200.00',
          netCashContributions: '1000.00',
        }),
      ],
    );
    const trade = {
      portfolioAccountId: 'account-pea',
      portfolioPositionId: 'position-1',
      quantity: '10',
    };
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [
        {
          ...trade,
          amount: '1000.00',
          id: 'buy',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: new Date('2026-01-02'),
        },
        {
          ...trade,
          amount: '1200.00',
          id: 'sell',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          executedAt: new Date('2026-03-02'),
        },
      ],
    );
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      createPosition({ isArchived: true }),
    ]);
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-02-01'),
          value: '1200.00',
        },
      ],
    );
    const { loadDashboardKpiServerData } =
      await import('./dashboard-server-data');
    const data = await loadDashboardKpiServerData(createProfile());
    expect(data.currentWealth?.totalValue).toBe('1200.00');
  });
  it('uses current cash in KPI fallback current wealth', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-life', 'Assurance vie', 'LIFE_INSURANCE'),
    ]);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [
        createAggregate('account-life', {
          cashBalance: '0.00',
          netCashContributions: '500.00',
        }),
      ],
    );
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [
        {
          amount: '500.00',
          executedAt: new Date('2026-06-06T00:00:00.000Z'),
          id: 'transaction-deposit',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioAccountId: 'account-life',
          portfolioPositionId: null,
        },
        {
          amount: '500.00',
          executedAt: new Date('2026-06-09T00:00:00.000Z'),
          id: 'transaction-buy',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioAccountId: 'account-life',
          portfolioPositionId: 'position-smh',
          quantity: '1.00000000',
          unitPrice: '500.00000000',
        },
      ],
    );
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      createPosition({
        id: 'position-smh',
        portfolioAccountId: 'account-life',
      }),
    ]);
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          portfolioPositionId: 'position-smh',
          valuedAt: new Date('2026-06-06T00:00:00.000Z'),
          value: '1058.84',
        },
      ],
    );

    const { loadDashboardKpiServerData } =
      await import('./dashboard-server-data');

    const kpiData = await loadDashboardKpiServerData(createProfile());

    expect(kpiData.currentWealth?.totalValue).toBe('1058.84');
    expect(kpiData.cashBalanceBreakdown).toEqual([]);
  });

  describe('materialized dashboard timelines', () => {
    it('loads one bounded period ledger for the composed cold cockpit', async () => {
      jest.useFakeTimers({ now: new Date('2026-08-15T12:00:00.000Z') });

      try {
        const annualPerformance = createAnnualPerformance();
        const computedAt = new Date('2026-08-01T00:00:00.000Z');

        findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
          createAnalyticsAggregate({
            annualPerformance,
            computedAt,
            netCashContributions: '900.00',
          }),
        );
        listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
          createAccount('account-pea', 'PEA Core', 'PEA'),
        ]);
        listUsablePrismaPortfolioProfileTimelineAggregateMock.mockImplementation(
          async (input) =>
            input.kind === 'WEALTH'
              ? [
                  {
                    computedAt,
                    value: {
                      accounts: [],
                      totalValue: '1100.00',
                      valuedAt: '2026-06-30T00:00:00.000Z',
                    },
                  },
                  {
                    computedAt,
                    value: {
                      accounts: [],
                      totalValue: '0.00',
                      valuedAt: '2025-12-31T00:00:00.000Z',
                    },
                  },
                ]
              : [
                  {
                    computedAt,
                    value: {
                      investedValue: '1000.00',
                      totalValue: '1100.00',
                      valuedAt: '2026-06-30T00:00:00.000Z',
                    },
                  },
                ],
        );
        listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock.mockResolvedValue(
          [
            {
              accountKind: 'PEA',
              amount: '100.00',
              assetType: null,
              executedAt: new Date('2026-07-01T00:00:00.000Z'),
              feeAmount: null,
              kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
            },
            {
              accountKind: 'PEA',
              amount: '50.00',
              assetType: null,
              executedAt: new Date('2026-05-01T00:00:00.000Z'),
              feeAmount: null,
              kind: PORTFOLIO_TRANSACTION_KINDS.fee,
            },
            {
              accountKind: 'PEA',
              amount: '200.00',
              assetType: 'ETF',
              executedAt: new Date('2026-04-01T00:00:00.000Z'),
              feeAmount: null,
              kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
            },
            {
              accountKind: 'PEA',
              amount: '1000.00',
              assetType: null,
              executedAt: new Date('2026-01-05T00:00:00.000Z'),
              feeAmount: null,
              kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
            },
          ],
        );

        const { loadDashboardCockpitServerData } =
          await import('./dashboard-server-data');

        const data = await loadDashboardCockpitServerData(createProfile());

        expect(
          listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock,
        ).toHaveBeenCalledTimes(1);
        expect(
          listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock,
        ).toHaveBeenCalledWith({
          from: new Date('2025-12-31T00:00:00.000Z'),
          profileId: 'profile-1',
          to: new Date('2026-08-15T12:00:00.000Z'),
        });
        expect(
          listPrismaPortfolioCalculationTransactionsByProfileIdMock,
        ).not.toHaveBeenCalled();
        expect(
          listPrismaPortfolioTransactionsByProfileIdMock,
        ).not.toHaveBeenCalled();
        expect(data.capitalInvestmentTimeline).toEqual([
          {
            investedValue: '1000.00',
            totalValue: '1100.00',
            valuedAt: new Date('2026-06-30T00:00:00.000Z'),
          },
          {
            investedValue: '0.00',
            totalValue: '0.00',
            valuedAt: new Date('2025-12-31T00:00:00.000Z'),
          },
        ]);
        expect(data.ytdReconciliation).toEqual(
          expect.objectContaining({
            fees: '50.00',
            income: '200.00',
            marketEffect: '-50.00',
            variation: '100.00',
            year: 2026,
          }),
        );
      } finally {
        jest.useRealTimers();
      }
    });

    it('loads one current-year period ledger on a secondary cache hit', async () => {
      jest.useFakeTimers({ now: new Date('2026-08-15T12:00:00.000Z') });

      try {
        readCacheMock.mockResolvedValueOnce({
          hit: true,
          value: {
            annualPerformanceRows: createAnnualPerformance().rows,
            capitalInvestmentTimeline: [],
            investmentValueTimeline: [],
            wealthTimeline: [],
          },
        });
        listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock.mockResolvedValueOnce(
          [
            {
              accountKind: 'BROKERAGE',
              amount: '200.00',
              assetType: 'ETF',
              executedAt: new Date('2026-04-01T00:00:00.000Z'),
              feeAmount: null,
              kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
            },
          ],
        );

        const { loadDashboardCockpitServerData } =
          await import('./dashboard-server-data');

        const data = await loadDashboardCockpitServerData(createProfile());

        expect(
          listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock,
        ).toHaveBeenCalledTimes(1);
        expect(
          listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock,
        ).toHaveBeenCalledWith({
          from: new Date('2026-01-01T00:00:00.000Z'),
          profileId: 'profile-1',
          to: new Date('2026-08-15T12:00:00.000Z'),
        });
        expect(
          listPrismaPortfolioCalculationTransactionsByProfileIdMock,
        ).not.toHaveBeenCalled();
        expect(
          listPrismaPortfolioTransactionsByProfileIdMock,
        ).not.toHaveBeenCalled();
        expect(
          findUsablePrismaPortfolioProfileAnalyticsAggregateMock,
        ).not.toHaveBeenCalled();
        expect(
          listUsablePrismaPortfolioProfileTimelineAggregateMock,
        ).not.toHaveBeenCalled();
        expect(data.ytdReconciliation).toEqual(
          expect.objectContaining({ income: '200.00', year: 2026 }),
        );
      } finally {
        jest.useRealTimers();
      }
    });

    it('returns complete aggregates without loading full calculation rows', async () => {
      const annualPerformance = createAnnualPerformance();
      const computedAt = new Date('2026-06-01T00:00:00.000Z');

      findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
        createAnalyticsAggregate({
          annualPerformance,
          computedAt,
          netCashContributions: '1000.00',
        }),
      );
      listUsablePrismaPortfolioProfileTimelineAggregateMock.mockImplementation(
        async (input) => {
          if (input.kind === 'WEALTH') {
            return [
              {
                computedAt,
                value: {
                  accounts: [],
                  totalValue: '1100.00',
                  valuedAt: '2026-12-31T00:00:00.000Z',
                },
              },
            ];
          }

          return [
            {
              computedAt,
              value: {
                investedValue: '1000.00',
                totalValue: '1100.00',
                valuedAt: '2026-12-31T00:00:00.000Z',
              },
            },
          ];
        },
      );
      listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock.mockResolvedValue(
        [],
      );

      const { loadDashboardSecondaryServerData } =
        await import('./dashboard-server-data');

      const data = await loadDashboardSecondaryServerData(createProfile());

      expect(data).toEqual({
        annualPerformanceRows: annualPerformance.rows,
        capitalInvestmentTimeline: [
          {
            investedValue: '1000.00',
            totalValue: '1100.00',
            valuedAt: new Date('2026-12-31T00:00:00.000Z'),
          },
        ],
        investmentValueTimeline: [
          {
            investedValue: '1000.00',
            totalValue: '1100.00',
            valuedAt: new Date('2026-12-31T00:00:00.000Z'),
          },
        ],
        wealthTimeline: [
          {
            accounts: [],
            totalValue: '1100.00',
            valuedAt: new Date('2026-12-31T00:00:00.000Z'),
          },
        ],
      });
      expect(
        findUsablePrismaPortfolioProfileAnalyticsAggregateMock,
      ).toHaveBeenCalledTimes(1);
      expect(
        listUsablePrismaPortfolioProfileTimelineAggregateMock,
      ).toHaveBeenCalledTimes(2);
      expect(
        listPrismaActivePortfolioAccountsByProfileIdMock,
      ).toHaveBeenCalledTimes(0);
      expect(
        listPrismaPortfolioTransactionsByProfileIdMock,
      ).toHaveBeenCalledTimes(0);
      expect(
        listPrismaPortfolioDashboardPeriodTransactionsByProfileIdMock,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          profileId: 'profile-1',
          to: expect.any(Date),
        }),
      );
      expect(
        listPrismaPortfolioCalculationTransactionsByProfileIdMock,
      ).toHaveBeenCalledTimes(0);
      expect(
        listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
      ).toHaveBeenCalledTimes(0);
      expect(listPrismaPortfolioTaxLotsByProfileIdMock).toHaveBeenCalledTimes(
        0,
      );
      expect(
        listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
      ).toHaveBeenCalledTimes(0);
      expect(listPrismaPortfolioPositionsByProfileIdMock).toHaveBeenCalledTimes(
        0,
      );
      expect(
        listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock,
      ).toHaveBeenCalledTimes(0);
      expect(
        listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
      ).toHaveBeenCalledTimes(0);
      expect(
        listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock,
      ).toHaveBeenCalledTimes(0);
    });

    it.each([
      {
        caseName: 'the profile aggregate predates both timelines',
        investmentComputedAt: '2026-06-02T00:00:00.000Z',
        profileComputedAt: '2026-06-01T00:00:00.000Z',
        wealthComputedAt: '2026-06-02T00:00:00.000Z',
      },
      {
        caseName:
          'the wealth and investment timelines have different generations',
        investmentComputedAt: '2026-06-01T00:00:00.000Z',
        profileComputedAt: '2026-06-03T00:00:00.000Z',
        wealthComputedAt: '2026-06-02T00:00:00.000Z',
      },
      {
        caseName:
          'one wealth timeline contains rows from different generations',
        extraWealthComputedAt: '2026-06-01T00:00:00.000Z',
        investmentComputedAt: '2026-06-02T00:00:00.000Z',
        profileComputedAt: '2026-06-03T00:00:00.000Z',
        wealthComputedAt: '2026-06-02T00:00:00.000Z',
      },
    ])(
      'uses the historical fallback when $caseName',
      async ({
        extraWealthComputedAt,
        investmentComputedAt,
        profileComputedAt,
        wealthComputedAt,
      }) => {
        findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
          createAnalyticsAggregate({
            annualPerformance: createAnnualPerformance(),
            computedAt: new Date(profileComputedAt),
          }),
        );
        listUsablePrismaPortfolioProfileTimelineAggregateMock.mockImplementation(
          async (input) => {
            const value =
              input.kind === 'WEALTH'
                ? {
                    accounts: [],
                    totalValue: '9999.00',
                    valuedAt: '2026-12-31T00:00:00.000Z',
                  }
                : {
                    investedValue: '9999.00',
                    totalValue: '9999.00',
                    valuedAt: '2026-12-31T00:00:00.000Z',
                  };
            const rows = [
              {
                computedAt: new Date(
                  input.kind === 'WEALTH'
                    ? wealthComputedAt
                    : investmentComputedAt,
                ),
                value,
              },
            ];

            if (input.kind === 'WEALTH' && extraWealthComputedAt) {
              rows.push({
                computedAt: new Date(extraWealthComputedAt),
                value,
              });
            }

            return rows;
          },
        );
        listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([]);
        listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
          [],
        );

        const { loadDashboardSecondaryServerData } =
          await import('./dashboard-server-data');

        await loadDashboardSecondaryServerData(createProfile());

        expect(
          listPrismaPortfolioCalculationTransactionsByProfileIdMock,
        ).toHaveBeenCalledWith('profile-1');
        expect(
          listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
        ).toHaveBeenCalledWith('profile-1');
        expect(listPrismaPortfolioTaxLotsByProfileIdMock).toHaveBeenCalledWith(
          'profile-1',
        );
        expect(
          listPrismaPortfolioTransactionsByProfileIdMock,
        ).not.toHaveBeenCalled();
      },
    );

    it('keeps threshold-60 capital sampling while returning the materialized wealth timeline', async () => {
      const timelineComputedAt = new Date('2026-07-31T00:00:00.000Z');
      const wealthRows = Array.from({ length: 72 }, (_, index) => {
        const valuedAt = new Date('2025-01-01T00:00:00.000Z');
        valuedAt.setUTCDate(valuedAt.getUTCDate() + index * 8);

        return {
          computedAt: timelineComputedAt,
          value: {
            accounts: [],
            totalValue: `${1000 + index}.00`,
            valuedAt: valuedAt.toISOString(),
          },
        };
      }).reverse();

      findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
        createAnalyticsAggregate({
          annualPerformance: createAnnualPerformance(),
          computedAt: new Date('2026-08-01T00:00:00.000Z'),
        }),
      );
      listUsablePrismaPortfolioProfileTimelineAggregateMock.mockImplementation(
        async (input) =>
          input.kind === 'WEALTH'
            ? wealthRows
            : [
                {
                  computedAt: timelineComputedAt,
                  value: {
                    investedValue: '1000.00',
                    totalValue: '1071.00',
                    valuedAt: '2026-07-23T00:00:00.000Z',
                  },
                },
              ],
      );
      listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
        createAccount('account-pea', 'PEA Core', 'PEA'),
      ]);
      listPrismaPortfolioTransactionsByProfileIdMock.mockResolvedValue([
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          id: 'transaction-deposit',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioAccountId: 'account-pea',
        }),
      ]);

      const { loadDashboardSecondaryServerData } =
        await import('./dashboard-server-data');

      const data = await loadDashboardSecondaryServerData(createProfile());
      const capitalDates = data.capitalInvestmentTimeline.map((point) =>
        point.valuedAt.toISOString().slice(0, 10),
      );
      const wealthDates = data.wealthTimeline.map((point) =>
        point.valuedAt.toISOString().slice(0, 10),
      );

      expect(wealthDates).toHaveLength(72);
      expect(wealthDates).toContain('2025-01-01');
      expect(capitalDates).toHaveLength(53);
      expect(capitalDates).not.toContain('2025-01-01');
      expect(capitalDates).toContain('2025-01-25');
      expect(capitalDates).toContain('2025-07-20');
      expect(capitalDates).toContain('2025-07-28');
      expect(capitalDates[0]).toBe('2026-07-23');
    });

    it('preserves the historical fallback when one materialized timeline is missing', async () => {
      findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
        createAnalyticsAggregate({
          annualPerformance: createAnnualPerformance(),
        }),
      );
      listUsablePrismaPortfolioProfileTimelineAggregateMock.mockImplementation(
        async (input) =>
          input.kind === 'WEALTH'
            ? [
                {
                  value: {
                    accounts: [],
                    totalValue: '9999.00',
                    valuedAt: '2026-12-31T00:00:00.000Z',
                  },
                },
              ]
            : [],
      );
      listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
        createAccount('account-pea', 'PEA Core', 'PEA'),
      ]);
      listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
        [],
      );
      listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
        createPosition({
          id: 'position-cw8',
          portfolioAccountId: 'account-pea',
        }),
      ]);
      listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
        [
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2024-12-31T00:00:00.000Z'),
            id: 'transaction-deposit',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
            portfolioAccountId: 'account-pea',
          }),
          {
            ...createTransaction({
              amount: '1000.00',
              executedAt: new Date('2024-12-31T00:00:00.000Z'),
              id: 'transaction-buy',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              portfolioAccountId: 'account-pea',
              portfolioPositionId: 'position-cw8',
            }),
            quantity: '1.00000000',
          },
        ],
      );
      listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
        [
          createValuationSnapshot({
            id: 'valuation-start',
            portfolioAccountId: 'account-pea',
            portfolioPositionId: 'position-cw8',
            value: '1000.00',
            valuedAt: new Date('2025-01-01T00:00:00.000Z'),
          }),
          createValuationSnapshot({
            id: 'valuation-end',
            portfolioAccountId: 'account-pea',
            portfolioPositionId: 'position-cw8',
            value: '1100.00',
            valuedAt: new Date('2025-12-31T00:00:00.000Z'),
          }),
        ],
      );

      const { loadDashboardSecondaryServerData } =
        await import('./dashboard-server-data');

      const data = await loadDashboardSecondaryServerData(createProfile());

      expect(data).toEqual({
        annualPerformanceRows: [
          {
            endValue: '1100.00',
            endValuedAt: '2025-12-31T00:00:00.000Z',
            gainLossAmount: '100.00',
            label: '2025',
            method: 'MODIFIED_DIETZ',
            netCashContributionsAmount: '0.00',
            performanceNeutralizedFlowsAmount: '0.00',
            performanceRate: 0.1,
            startValue: '1000.00',
            startValuedAt: '2025-01-01T00:00:00.000Z',
            status: 'complete',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2025,
          },
          {
            endValue: null,
            endValuedAt: null,
            gainLossAmount: null,
            label: '2024',
            method: 'NOT_COMPUTABLE',
            netCashContributionsAmount: '1000.00',
            performanceNeutralizedFlowsAmount: '1000.00',
            performanceRate: null,
            startValue: null,
            startValuedAt: null,
            status: 'missing_start_value',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2024,
          },
        ],
        capitalInvestmentTimeline: [
          {
            investedValue: '1000.00',
            totalValue: '1100.00',
            valuedAt: new Date('2025-12-31T00:00:00.000Z'),
          },
          {
            investedValue: '1000.00',
            totalValue: '1000.00',
            valuedAt: new Date('2025-01-01T00:00:00.000Z'),
          },
        ],
        investmentValueTimeline: [
          {
            investedValue: '1000.00',
            totalValue: '1100.00',
            valuedAt: new Date('2025-12-31T00:00:00.000Z'),
          },
          {
            investedValue: '1000.00',
            totalValue: '1000.00',
            valuedAt: new Date('2025-01-01T00:00:00.000Z'),
          },
        ],
        wealthTimeline: [
          {
            accounts: [
              {
                accountId: 'account-pea',
                accountName: 'PEA Core',
                totalValue: '1100.00',
              },
            ],
            totalValue: '1100.00',
            valuedAt: new Date('2025-12-31T00:00:00.000Z'),
          },
          {
            accounts: [
              {
                accountId: 'account-pea',
                accountName: 'PEA Core',
                totalValue: '1000.00',
              },
            ],
            totalValue: '1000.00',
            valuedAt: new Date('2025-01-01T00:00:00.000Z'),
          },
        ],
      });
      expect(
        listPrismaPortfolioCalculationTransactionsByProfileIdMock,
      ).toHaveBeenCalledWith('profile-1');
      expect(
        listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
      ).toHaveBeenCalledWith('profile-1');
      expect(listPrismaPortfolioTaxLotsByProfileIdMock).toHaveBeenCalledWith(
        'profile-1',
      );
    });
  });

  it('recomputes secondary data when materialized annual performance misses net cash contributions', async () => {
    const annualPerformance = createAnnualPerformance();

    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({
        annualPerformance: {
          ...annualPerformance,
          rows: annualPerformance.rows.map((row) => ({
            endValue: row.endValue,
            endValuedAt: row.endValuedAt,
            gainLossAmount: row.gainLossAmount,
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
      }),
    );
    listUsablePrismaPortfolioProfileTimelineAggregateMock.mockResolvedValue([
      {
        value: {
          accounts: [],
          totalValue: '1100.00',
          valuedAt: '2026-12-31T00:00:00.000Z',
        },
      },
    ]);
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([]);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [],
    );

    const { loadDashboardSecondaryServerData } =
      await import('./dashboard-server-data');

    await loadDashboardSecondaryServerData(createProfile());

    expect(
      listPrismaPortfolioCalculationTransactionsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(listPrismaPortfolioTaxLotsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
  });

  it('builds invested-capital chart points from total wealth and net contributions', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
    ]);
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      createPosition({
        id: 'position-cw8',
        portfolioAccountId: 'account-pea',
      }),
    ]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [
        createTransaction({
          amount: '1500.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioAccountId: 'account-pea',
        }),
        createTransaction({
          amount: '1500.00',
          executedAt: new Date('2026-01-02T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioAccountId: 'account-pea',
          portfolioPositionId: 'position-cw8',
        }),
      ],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
      [
        createValuationSnapshot({
          portfolioAccountId: 'account-pea',
          portfolioPositionId: 'position-cw8',
          value: '1700.00',
          valuedAt: new Date('2026-02-01T00:00:00.000Z'),
        }),
      ],
    );

    const { loadDashboardSecondaryServerData } =
      await import('./dashboard-server-data');

    const data = await loadDashboardSecondaryServerData(createProfile());

    expect(data.capitalInvestmentTimeline[0]).toMatchObject({
      investedValue: '1500.00',
      totalValue: '1700.00',
      valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    });
  });

  it('loads asset allocation from fresh profile aggregate while rebuilding account allocation', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
    ]);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [
        createAggregate('account-pea', {
          cashBalance: '500.00',
        }),
      ],
    );
    listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          accountId: 'account-pea',
          latestValuedAt: new Date('2026-06-01T00:00:00.000Z'),
          positionValueTotal: '1000.00',
        },
      ],
    );
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({
        assetAllocation: {
          families: [
            {
              detail: 'Trackers indiciels',
              family: 'etf',
              label: 'ETF',
              percentage: 100,
              totalValue: '1000.00',
            },
          ],
          hiddenSupportCount: 0,
          supports: [
            {
              assetType: 'ETF',
              detail: null,
              family: 'etf',
              id: 'isin:LU1681043599',
              isin: 'LU1681043599',
              label: 'Amundi MSCI World',
              percentage: 100,
              symbol: 'CW8',
              totalValue: '1000.00',
            },
          ],
          totalSupportCount: 1,
          totalValue: '1000.00',
        },
      }),
    );

    const { loadDashboardAllocationServerData } =
      await import('./dashboard-server-data');

    const data = await loadDashboardAllocationServerData('profile-1');

    expect(
      findUsablePrismaPortfolioProfileAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({ profileId: 'profile-1' });
    expect(listPrismaPortfolioPositionsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(
      listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(data.assetTypeAllocation).toMatchObject({
      families: [
        expect.objectContaining({
          family: 'etf',
          totalValue: '1000.00',
        }),
      ],
      totalValue: 1000,
    });
  });

  it('loads compact allocation through its cache without building full allocation families', async () => {
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({
        assetAllocation: {
          families: [
            {
              detail: 'Trackers indiciels',
              family: 'etf',
              label: 'ETF',
              percentage: 100,
              totalValue: '1000.00',
            },
          ],
          hiddenSupportCount: 0,
          supports: [
            {
              assetType: 'ETF',
              detail: null,
              family: 'etf',
              id: 'isin:LU1681043599',
              isin: 'LU1681043599',
              label: 'Amundi MSCI World',
              percentage: 100,
              symbol: 'CW8',
              totalValue: '1000.00',
            },
          ],
          totalSupportCount: 1,
          totalValue: '1000.00',
        },
      }),
    );

    const { loadDashboardCompactAllocationServerData } =
      await import('./dashboard-server-data');

    const data = await loadDashboardCompactAllocationServerData('profile-1');

    expect(readThroughCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'compact-allocation' }),
    );
    expect(readThroughCacheMock).toHaveBeenCalledTimes(1);
    expect(
      findUsablePrismaPortfolioProfileAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({ profileId: 'profile-1' });
    expect(
      listPrismaActivePortfolioAccountsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(listPrismaPortfolioPositionsByProfileIdMock).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationTransactionsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
    ).not.toHaveBeenCalled();
    expect(listPrismaPortfolioTaxLotsByProfileIdMock).not.toHaveBeenCalled();
    expect(writeCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'compact-allocation',
        value: {
          assetTypeAllocation: expect.objectContaining({
            totalSupportCount: 1,
            totalValue: 1000,
          }),
        },
      }),
    );
    expect(data).toEqual({
      assetTypeAllocation: {
        families: [
          expect.objectContaining({
            family: 'etf',
            totalValue: '1000.00',
          }),
        ],
        hiddenSupportCount: 0,
        supports: [expect.objectContaining({ id: 'isin:LU1681043599' })],
        totalSupportCount: 1,
        totalValue: 1000,
      },
    });
  });

  it('uses the scoped ledger to exclude sold holdings in compact allocation fallback', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
    ]);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [createAggregate('account-pea', { cashBalance: '500.00' })],
    );
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({ assetAllocation: null }),
    );
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      createPosition({
        assetType: 'ETF',
        id: 'position-cw8',
        label: 'Amundi MSCI World',
        portfolioAccountId: 'account-pea',
        symbol: 'CW8',
      }),
    ]);
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          portfolioPositionId: 'position-cw8',
          valuedAt: new Date('2026-06-01T00:00:00.000Z'),
          value: '1000.00',
        },
      ],
    );

    const { loadDashboardCompactAllocationServerData } =
      await import('./dashboard-server-data');

    const data = await loadDashboardCompactAllocationServerData('profile-1');

    expect(readThroughCacheMock).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'compact-allocation' }),
    );
    expect(readThroughCacheMock).toHaveBeenCalledTimes(1);
    expect(
      listPrismaActivePortfolioAccountAnalyticsAggregateCoverageMock,
    ).not.toHaveBeenCalled();
    expect(
      listPrismaPortfolioCalculationTransactionsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(listPrismaPortfolioTaxLotsByProfileIdMock).not.toHaveBeenCalled();
    expect(data.assetTypeAllocation).toMatchObject({
      families: [
        expect.objectContaining({ family: 'etf', totalValue: '1000.00' }),
        expect.objectContaining({ family: 'cash', totalValue: '500.00' }),
      ],
      totalSupportCount: 2,
      totalValue: 1500,
    });
  });

  it('falls back to scoped support valuation reads when the profile aggregate has no asset allocation', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createAccount('account-pea', 'PEA Core', 'PEA'),
    ]);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [
        createAggregate('account-pea', {
          cashBalance: '500.00',
        }),
      ],
    );
    listPrismaLatestActivePortfolioAccountValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          accountId: 'account-pea',
          latestValuedAt: new Date('2026-06-01T00:00:00.000Z'),
          positionValueTotal: '1000.00',
        },
      ],
    );
    findUsablePrismaPortfolioProfileAnalyticsAggregateMock.mockResolvedValue(
      createAnalyticsAggregate({ assetAllocation: null }),
    );
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      createPosition({
        assetType: 'ETF',
        id: 'position-cw8',
        label: 'Amundi MSCI World',
        portfolioAccountId: 'account-pea',
        symbol: 'CW8',
      }),
    ]);
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        {
          portfolioPositionId: 'position-cw8',
          valuedAt: new Date('2026-06-01T00:00:00.000Z'),
          value: '1000.00',
        },
      ],
    );

    const { loadDashboardAllocationServerData } =
      await import('./dashboard-server-data');

    const data = await loadDashboardAllocationServerData('profile-1');

    expect(
      findUsablePrismaPortfolioProfileAnalyticsAggregateMock,
    ).toHaveBeenCalledWith({ profileId: 'profile-1' });
    expect(listPrismaPortfolioPositionsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(
      listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(data.assetTypeAllocation).toMatchObject({
      families: [
        expect.objectContaining({
          family: 'etf',
          totalValue: '1000.00',
        }),
        expect.objectContaining({
          family: 'cash',
          totalValue: '500.00',
        }),
      ],
      totalSupportCount: 2,
      totalValue: 1500,
    });
  });
});

function createAccount(id: string, name: string, kind: string) {
  return {
    id,
    kind,
    name,
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perAnnuityStartAge: null,
    perAnnuityType: null,
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    taxExitMode: null,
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

function createAggregate(
  accountId: string,
  values: Partial<{
    cashBalance: string;
    couponsTotal: string;
    distributionsTotal: string;
    dividendsTotal: string;
    feesTotal: string;
    incomeTotal: string;
    netCashContributions: string;
    otherIncomeTotal: string;
  }> = {},
) {
  return {
    accountId,
    cashBalance: values.cashBalance ?? '0.00',
    couponsTotal: values.couponsTotal ?? '0.00',
    distributionsTotal: values.distributionsTotal ?? '0.00',
    dividendsTotal: values.dividendsTotal ?? '0.00',
    feesTotal: values.feesTotal ?? '0.00',
    incomeTotal: values.incomeTotal ?? '0.00',
    netCashContributions: values.netCashContributions ?? '0.00',
    otherIncomeTotal: values.otherIncomeTotal ?? '0.00',
  };
}

function createPosition(
  values: Partial<{
    assetType: string;
    id: string;
    isArchived: boolean;
    isin: string | null;
    label: string;
    portfolioAccountId: string;
    symbol: string | null;
  }> = {},
) {
  return {
    assetType: values.assetType ?? 'ETF',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: values.id ?? 'position-1',
    isArchived: values.isArchived ?? false,
    isin: values.isin ?? null,
    label: values.label ?? 'ETF Monde',
    portfolioAccountId: values.portfolioAccountId ?? 'account-pea',
    symbol: values.symbol ?? 'CW8',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createTransaction(
  values: Partial<{
    amount: string;
    executedAt: Date;
    id: string;
    kind: string;
    portfolioAccountId: string;
    portfolioPositionId: string | null;
  }> = {},
) {
  return {
    amount: values.amount ?? '0.00',
    assetType: 'ETF',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    executedAt: values.executedAt ?? new Date('2026-01-01T00:00:00.000Z'),
    feeAmount: '0.00',
    id: values.id ?? 'transaction-1',
    kind: values.kind ?? PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    portfolioAccountId: values.portfolioAccountId ?? 'account-pea',
    portfolioPositionId: valueOrDefault(values.portfolioPositionId, null),
    quantity: null,
    unitPrice: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createValuationSnapshot(
  values: Partial<{
    id: string;
    portfolioAccountId: string;
    portfolioPositionId: string;
    value: string;
    valuedAt: Date;
  }> = {},
) {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: values.id ?? 'valuation-1',
    portfolioAccountId: values.portfolioAccountId ?? 'account-pea',
    portfolioPositionId: values.portfolioPositionId ?? 'position-1',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    value: values.value ?? '0.00',
    valuedAt: values.valuedAt ?? new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createAnalyticsAggregate(
  values: Partial<{
    annualPerformance: unknown;
    assetAllocation: unknown;
    cashBalance: string;
    latestCashBalance: string | null;
    computedAt: Date;
    latestPositionValue: string | null;
    latestTotalValue: string | null;
    latestValuedAt: Date | null;
    netCashContributions: string;
    portfolioAccountId: string;
    unrealizedGainLossAmount: string | null;
    unrealizedGainLossRate: string | null;
  }> = {},
) {
  return {
    annualPerformance: valueOrDefault(values.annualPerformance, null),
    assetAllocation: valueOrDefault(values.assetAllocation, null),
    cashBalance: valueOrDefault(values.cashBalance, '0.00'),
    computedAt: valueOrDefault(
      values.computedAt,
      new Date('2026-06-01T00:00:00.000Z'),
    ),
    feesTotal: '0.00',
    id: 'aggregate-1',
    incomeTotal: '0.00',
    lastError: null,
    latestPositionValue: valueOrDefault(values.latestPositionValue, null),
    latestCashBalance: valueOrDefault(values.latestCashBalance, null),
    latestTotalValue: valueOrDefault(values.latestTotalValue, null),
    latestValuedAt: valueOrDefault(values.latestValuedAt, null),
    netCashContributions: valueOrDefault(values.netCashContributions, '0.00'),
    portfolioAccountId: valueOrDefault(
      values.portfolioAccountId,
      'account-pea',
    ),
    profileId: 'profile-1',
    staleReason: null,
    status: 'FRESH',
    taxTrackingSummary: null,
    unrealizedGainLossAmount: valueOrDefault(
      values.unrealizedGainLossAmount,
      null,
    ),
    unrealizedGainLossRate: valueOrDefault(values.unrealizedGainLossRate, null),
    unrealizedGainTaxTrackingSummary: null,
    version: 4,
  };
}

function valueOrDefault<T>(value: T | undefined, defaultValue: T) {
  return value === undefined ? defaultValue : value;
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
