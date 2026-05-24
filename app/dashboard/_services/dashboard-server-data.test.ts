import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { ProfileSummary } from '@/lib/auth/profile';

const listPrismaActivePortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationTransactionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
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

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByProfileId: jest.fn(),
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  listPrismaPortfolioCalculationTransactionsByProfileId:
    listPrismaPortfolioCalculationTransactionsByProfileIdMock,
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId:
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  listPrismaLatestActivePortfolioAccountValuationsByProfileId: jest.fn(),
  listPrismaLatestActivePortfolioPositionValuationsByProfileId: jest.fn(),
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId: jest.fn(),
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByProfileId: jest.fn(),
}));

describe('dashboard server data split loaders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    readCacheMock.mockResolvedValue({ hit: false, value: null });
    writeCacheMock.mockResolvedValue(true);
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
    ).not.toHaveBeenCalled();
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
});

function createAccount(id: string, name: string, kind: string) {
  return {
    id,
    kind,
    name,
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
