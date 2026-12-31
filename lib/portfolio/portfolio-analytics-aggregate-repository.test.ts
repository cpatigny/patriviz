import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES,
  PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
} from './portfolio-analytics-aggregate-constants';
import type * as PortfolioAnalyticsAggregateRepositoryModule from './portfolio-analytics-aggregate-repository';

jest.mock('server-only', () => ({}));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(),
    portfolioAccountAnalyticsAggregate: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    portfolioProfileAnalyticsAggregate: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

const { prisma } = jest.requireMock('@/lib/prisma') as {
  prisma: {
    $transaction: jest.MockedFunction<TransactionMock>;
    portfolioAccountAnalyticsAggregate: {
      findFirst: jest.MockedFunction<FindFirstMock>;
      updateMany: jest.MockedFunction<UpdateManyMock>;
    };
    portfolioProfileAnalyticsAggregate: {
      findFirst: jest.MockedFunction<FindFirstMock>;
      findUnique: jest.MockedFunction<FindFirstMock>;
      updateMany: jest.MockedFunction<UpdateManyMock>;
      upsert: jest.MockedFunction<UpsertMock>;
    };
  };
};

const {
  findPrismaPortfolioAccountAnalyticsAggregate,
  findPrismaPortfolioProfileAnalyticsAggregate,
  findUsablePrismaPortfolioAccountAnalyticsAggregate,
  findUsablePrismaPortfolioProfileAnalyticsAggregate,
  markPrismaPortfolioAccountAnalyticsAggregateFailed,
  markPrismaPortfolioAccountAnalyticsAggregatesStale,
  markPrismaPortfolioProfileAnalyticsAggregateFailed,
  markPrismaPortfolioProfileAnalyticsAggregateStale,
  upsertFreshPrismaPortfolioAccountAnalyticsAggregate,
  upsertFreshPrismaPortfolioProfileAnalyticsAggregate,
} = jest.requireActual<typeof PortfolioAnalyticsAggregateRepositoryModule>(
  './portfolio-analytics-aggregate-repository',
);

type FindFirstMock = (args: unknown) => Promise<unknown | null>;
type TransactionMock = (
  callback: (transaction: TransactionClientMock) => unknown,
) => Promise<unknown>;
type UpdateManyMock = (args: unknown) => Promise<{ count: number }>;
type UpsertMock = (args: unknown) => Promise<unknown>;

type TransactionClientMock = {
  $queryRaw: () => Promise<{ id: string }[]>;
  portfolioProfileAnalyticsAggregate: typeof prisma.portfolioProfileAnalyticsAggregate;
  portfolioAccount: {
    findFirst: jest.MockedFunction<FindFirstMock>;
  };
  portfolioAccountAnalyticsAggregate: {
    findFirst: FindFirstMock;
    upsert: jest.MockedFunction<UpsertMock>;
  };
};

describe('portfolio analytics aggregate repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.portfolioProfileAnalyticsAggregate.findFirst.mockResolvedValue({
      id: 'claim',
    });
    prisma.$transaction.mockImplementation(async (callback) =>
      callback(createTransactionClient()),
    );
  });

  it('reads account aggregates within an explicit profile scope', async () => {
    prisma.portfolioAccountAnalyticsAggregate.findFirst.mockResolvedValueOnce(
      createAccountAggregateRow({
        cashBalance: createDecimal('1200.50'),
        status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.stale,
      }),
    );

    await expect(
      findPrismaPortfolioAccountAnalyticsAggregate({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      cashBalance: '1200.50',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.stale,
    });
    expect(
      prisma.portfolioAccountAnalyticsAggregate.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      },
    });
  });

  it('returns only fresh current-version account aggregates as usable', async () => {
    prisma.portfolioAccountAnalyticsAggregate.findFirst.mockResolvedValueOnce(
      createAccountAggregateRow(),
    );

    await expect(
      findUsablePrismaPortfolioAccountAnalyticsAggregate({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    });
    expect(
      prisma.portfolioAccountAnalyticsAggregate.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        realizedGainLossExcludedCount: {
          not: null,
        },
        realizedGainLossTransactionCount: {
          not: null,
        },
        status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
        version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
      },
    });
  });

  it('returns null when a version mismatch requires fallback', async () => {
    prisma.portfolioAccountAnalyticsAggregate.findFirst.mockResolvedValueOnce(
      null,
    );

    await expect(
      findUsablePrismaPortfolioAccountAnalyticsAggregate({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toBeNull();
  });

  it('verifies account ownership before upserting a fresh account aggregate', async () => {
    const transaction = createTransactionClient();
    prisma.$transaction.mockImplementationOnce(async (callback) =>
      callback(transaction),
    );
    transaction.portfolioAccount.findFirst.mockResolvedValueOnce({
      id: 'account-1',
    });
    transaction.portfolioAccountAnalyticsAggregate.upsert.mockResolvedValueOnce(
      createAccountAggregateRow({
        cashBalance: createDecimal('42.00'),
      }),
    );

    await expect(
      upsertFreshPrismaPortfolioAccountAnalyticsAggregate({
        generation: 'rebuilding:current',
        computedAt: new Date('2026-06-08T10:00:00.000Z'),
        data: {
          assetAllocation: { totalValue: '42.00' },
          cashBalance: '42.00',
          taxTrackingSummary: { status: 'estimated' },
        },
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      cashBalance: '42.00',
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
    });
    expect(transaction.portfolioAccount.findFirst).toHaveBeenCalledWith({
      select: { id: true },
      where: {
        id: 'account-1',
        profileId: 'profile-1',
      },
    });
    expect(
      transaction.portfolioAccountAnalyticsAggregate.upsert,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          portfolioAccountId: 'account-1',
          profileId: 'profile-1',
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
          version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
        }),
        where: {
          profileId_portfolioAccountId: {
            portfolioAccountId: 'account-1',
            profileId: 'profile-1',
          },
        },
      }),
    );
  });

  it('does not upsert an account aggregate for an inaccessible account', async () => {
    const transaction = createTransactionClient();
    prisma.$transaction.mockImplementationOnce(async (callback) =>
      callback(transaction),
    );
    transaction.portfolioAccount.findFirst.mockResolvedValueOnce(null);

    await expect(
      upsertFreshPrismaPortfolioAccountAnalyticsAggregate({
        generation: 'rebuilding:current',
        portfolioAccountId: 'account-1',
        profileId: 'profile-2',
      }),
    ).resolves.toBeNull();
    expect(
      transaction.portfolioAccountAnalyticsAggregate.upsert,
    ).not.toHaveBeenCalled();
  });

  it('upserts fresh profile aggregates at the current version', async () => {
    prisma.portfolioProfileAnalyticsAggregate.upsert.mockResolvedValueOnce(
      createProfileAggregateRow({
        cashBalance: createDecimal('1500.00'),
      }),
    );

    await expect(
      upsertFreshPrismaPortfolioProfileAnalyticsAggregate({
        generation: 'rebuilding:current',
        data: {
          cashBalance: '1500.00',
        },
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      cashBalance: '1500.00',
      profileId: 'profile-1',
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
    });
    expect(
      prisma.portfolioProfileAnalyticsAggregate.upsert,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          profileId: 'profile-1',
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
          version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
        }),
        where: { profileId: 'profile-1' },
      }),
    );
  });

  it('rejects late profile writes after erasure and after a newer claim', async () => {
    prisma.$transaction.mockImplementationOnce(async (callback) =>
      callback({ ...createTransactionClient(), $queryRaw: async () => [] }),
    );
    await expect(
      upsertFreshPrismaPortfolioProfileAnalyticsAggregate({
        generation: 'rebuilding:current',
        profileId: 'profile-1',
      }),
    ).rejects.toThrow('no longer available');
    prisma.portfolioProfileAnalyticsAggregate.findFirst.mockResolvedValueOnce(
      null,
    );
    await expect(
      upsertFreshPrismaPortfolioProfileAnalyticsAggregate({
        profileId: 'profile-1',
        generation: 'rebuilding:old',
      }),
    ).rejects.toThrow('superseded');
    expect(
      prisma.portfolioProfileAnalyticsAggregate.upsert,
    ).not.toHaveBeenCalled();
  });

  it('marks account aggregates stale within one profile only', async () => {
    prisma.portfolioAccountAnalyticsAggregate.updateMany.mockResolvedValueOnce({
      count: 2,
    });

    await expect(
      markPrismaPortfolioAccountAnalyticsAggregatesStale({
        portfolioAccountIds: ['account-1', 'account-1', 'account-2'],
        profileId: 'profile-1',
        reason: 'transaction.updated',
      }),
    ).resolves.toBe(2);
    expect(
      prisma.portfolioAccountAnalyticsAggregate.updateMany,
    ).toHaveBeenCalledWith({
      data: {
        staleReason: 'transaction.updated',
        status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.stale,
      },
      where: {
        portfolioAccountId: {
          in: ['account-1', 'account-2'],
        },
        profileId: 'profile-1',
      },
    });
  });

  it('marks profile aggregates stale by profile id', async () => {
    prisma.portfolioProfileAnalyticsAggregate.updateMany.mockResolvedValueOnce({
      count: 1,
    });

    await expect(
      markPrismaPortfolioProfileAnalyticsAggregateStale({
        profileId: 'profile-1',
        reason: 'account.archived',
      }),
    ).resolves.toBe(true);
    expect(
      prisma.portfolioProfileAnalyticsAggregate.updateMany,
    ).toHaveBeenCalledWith({
      data: {
        staleReason: 'account.archived',
        status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.stale,
      },
      where: { profileId: 'profile-1' },
    });
  });

  it('records failed account recomputes only after ownership verification', async () => {
    const transaction = createTransactionClient();
    prisma.$transaction.mockImplementationOnce(async (callback) =>
      callback(transaction),
    );
    transaction.portfolioAccount.findFirst.mockResolvedValueOnce({
      id: 'account-1',
    });
    transaction.portfolioAccountAnalyticsAggregate.upsert.mockResolvedValueOnce(
      createAccountAggregateRow({
        lastError: 'recompute failed',
        status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
      }),
    );

    await expect(
      markPrismaPortfolioAccountAnalyticsAggregateFailed({
        generation: 'rebuilding:current',
        error: 'recompute failed',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      lastError: 'recompute failed',
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
    });
    expect(
      transaction.portfolioAccountAnalyticsAggregate.upsert,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          lastError: 'recompute failed',
          portfolioAccountId: 'account-1',
          profileId: 'profile-1',
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
        }),
      }),
    );
  });

  it('records failed profile recomputes', async () => {
    prisma.portfolioProfileAnalyticsAggregate.upsert.mockResolvedValueOnce(
      createProfileAggregateRow({
        lastError: 'profile recompute failed',
        status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
      }),
    );

    await expect(
      markPrismaPortfolioProfileAnalyticsAggregateFailed({
        generation: 'rebuilding:current',
        error: 'profile recompute failed',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      lastError: 'profile recompute failed',
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
    });
  });

  it('reads usable profile aggregates only at fresh current version', async () => {
    prisma.portfolioProfileAnalyticsAggregate.findFirst.mockResolvedValueOnce(
      createProfileAggregateRow(),
    );

    await expect(
      findUsablePrismaPortfolioProfileAnalyticsAggregate({
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    });
    expect(
      prisma.portfolioProfileAnalyticsAggregate.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        profileId: 'profile-1',
        realizedGainLossExcludedCount: {
          not: null,
        },
        realizedGainLossTransactionCount: {
          not: null,
        },
        status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
        version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
      },
    });
  });

  it.each([
    { computedAt: new Date('2025-03-01') },
    { computedAt: null },
    { assetAllocation: { totalValue: 'invalid' } },
    { annualPerformance: { rows: [{}] } },
    { taxTrackingSummary: { accountEstimates: [null] } },
  ])('rejects expired or broken JSON payloads %j', async (override) => {
    prisma.portfolioProfileAnalyticsAggregate.findFirst.mockResolvedValueOnce(
      createProfileAggregateRow(override),
    );
    await expect(
      findUsablePrismaPortfolioProfileAnalyticsAggregate({
        profileId: 'profile-1',
      }),
    ).resolves.toBeNull();
  });
  it('reads profile aggregates by profile id', async () => {
    prisma.portfolioProfileAnalyticsAggregate.findUnique.mockResolvedValueOnce(
      createProfileAggregateRow(),
    );

    await expect(
      findPrismaPortfolioProfileAnalyticsAggregate({
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      profileId: 'profile-1',
    });
    expect(
      prisma.portfolioProfileAnalyticsAggregate.findUnique,
    ).toHaveBeenCalledWith({
      where: { profileId: 'profile-1' },
    });
  });
});

function createTransactionClient(): TransactionClientMock {
  return {
    $queryRaw: async () => [{ id: 'profile-1' }],
    portfolioProfileAnalyticsAggregate:
      prisma.portfolioProfileAnalyticsAggregate,
    portfolioAccount: {
      findFirst: jest.fn() as jest.MockedFunction<FindFirstMock>,
    },
    portfolioAccountAnalyticsAggregate: {
      findFirst: async () => ({ id: 'claim' }),
      upsert: jest.fn() as jest.MockedFunction<UpsertMock>,
    },
  };
}

function createProfileAggregateRow(overrides: Partial<TestAggregateRow> = {}) {
  return {
    ...createBaseAggregateRow(),
    ...overrides,
  };
}

function createAccountAggregateRow(
  overrides: Partial<TestAggregateRow & { portfolioAccountId: string }> = {},
) {
  return {
    ...createBaseAggregateRow(),
    portfolioAccountId: 'account-1',
    ...overrides,
  };
}

function createBaseAggregateRow(): TestAggregateRow {
  return {
    annualPerformance: null,
    assetAllocation: null,
    cashBalance: createDecimal('0.00'),
    computedAt: new Date(),
    feesTotal: createDecimal('0.00'),
    id: 'aggregate-1',
    incomeTotal: createDecimal('0.00'),
    lastError: null,
    latestCashBalance: null,
    latestPositionValue: null,
    latestTotalValue: null,
    latestValuedAt: null,
    netCashContributions: createDecimal('0.00'),
    profileId: 'profile-1',
    staleReason: null,
    status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
    taxTrackingSummary: null,
    unrealizedGainLossAmount: null,
    unrealizedGainLossRate: null,
    unrealizedGainTaxTrackingSummary: null,
    version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
  };
}

function createDecimal(value: string) {
  return {
    toString: () => value,
  };
}

type TestAggregateRow = {
  annualPerformance: unknown;
  assetAllocation: unknown;
  cashBalance: ReturnType<typeof createDecimal>;
  computedAt: Date | null;
  feesTotal: ReturnType<typeof createDecimal>;
  id: string;
  incomeTotal: ReturnType<typeof createDecimal>;
  lastError: string | null;
  latestCashBalance: ReturnType<typeof createDecimal> | null;
  latestPositionValue: ReturnType<typeof createDecimal> | null;
  latestTotalValue: ReturnType<typeof createDecimal> | null;
  latestValuedAt: Date | null;
  netCashContributions: ReturnType<typeof createDecimal>;
  profileId: string;
  staleReason: string | null;
  status: (typeof PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES)[keyof typeof PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES];
  taxTrackingSummary: unknown;
  unrealizedGainLossAmount: ReturnType<typeof createDecimal> | null;
  unrealizedGainLossRate: ReturnType<typeof createDecimal> | null;
  unrealizedGainTaxTrackingSummary: unknown;
  version: number;
};
