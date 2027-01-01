import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const findProfileTaxSettingsMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listProfileIdsMock = jest.fn<(...args: unknown[]) => Promise<string[]>>();
const listAccountAggregateCoverageMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const markAccountFailedMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const markProfileFailedMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertAccountMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertProfileMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const calculateAccountMock = jest.fn<(...args: unknown[]) => unknown>();
const calculateProfileMock = jest.fn<(...args: unknown[]) => unknown>();
const replaceAccountTimelineMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const replaceProfileTimelineMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listAccountTimelineRowsByProfileMock =
  jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const createAccountWealthTimelinePointsMock =
  jest.fn<(...args: unknown[]) => unknown[]>();
const createInvestmentTimelinePointsMock =
  jest.fn<(...args: unknown[]) => unknown[]>();
const createProfileWealthTimelinePointsMock =
  jest.fn<(...args: unknown[]) => unknown[]>();
const deserializeAccountWealthTimelinePointsMock =
  jest.fn<(...args: unknown[]) => unknown[]>();
const deserializeInvestmentTimelinePointsMock =
  jest.fn<(...args: unknown[]) => unknown[]>();
const calculateInvestmentValueTimelineFromAccountTimelinesMock = jest.fn<
  (...args: unknown[]) => unknown[]
>(() => [
  { investedValue: '100.00', totalValue: '120.00', valuedAt: new Date() },
]);
const findAccountMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listAccountsMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listPositionsMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listTransactionsMock =
  jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listValuationsMock =
  jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listTaxLotsMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const writeServerLogMock = jest.fn<(...args: unknown[]) => void>();
const calculateInvestmentValueTimelineMock = jest.fn<
  (...args: unknown[]) => unknown[]
>(() => [
  { investedValue: '100.00', totalValue: '120.00', valuedAt: new Date() },
]);

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

jest.mock('./portfolio-analytics-publication-repository', () => ({
  beginAnalyticsRebuild: jest.fn(async () => 'claim'),
}));
jest.mock('./portfolio-analytics-aggregate-repository', () => ({
  findPrismaPortfolioAnalyticsAggregateProfileTaxSettings:
    findProfileTaxSettingsMock,
  listPrismaActivePortfolioAccountAnalyticsAggregateCoverage:
    listAccountAggregateCoverageMock,
  listPrismaPortfolioAnalyticsAggregateProfileIds: listProfileIdsMock,
  markPrismaPortfolioAccountAnalyticsAggregateFailed: markAccountFailedMock,
  markPrismaPortfolioProfileAnalyticsAggregateFailed: markProfileFailedMock,
  upsertFreshPrismaPortfolioAccountAnalyticsAggregate: upsertAccountMock,
  upsertFreshPrismaPortfolioProfileAnalyticsAggregate: upsertProfileMock,
}));

jest.mock('./portfolio-analytics-aggregate-service', () => ({
  calculatePortfolioAccountAnalyticsAggregate: calculateAccountMock,
  calculatePortfolioProfileAnalyticsAggregate: calculateProfileMock,
}));

jest.mock('./portfolio-analytics-timeline-aggregate-repository', () => ({
  listUsablePrismaPortfolioAccountTimelineAggregatesByProfile:
    listAccountTimelineRowsByProfileMock,
  replaceFreshPrismaPortfolioAccountTimelineAggregate:
    replaceAccountTimelineMock,
  replaceFreshPrismaPortfolioProfileTimelineAggregate:
    replaceProfileTimelineMock,
}));

jest.mock('./portfolio-analytics-timeline-aggregate-service', () => ({
  calculatePortfolioInvestmentValueTimelineFromAccountTimelines:
    calculateInvestmentValueTimelineFromAccountTimelinesMock,
  createAccountWealthTimelineAggregatePoints:
    createAccountWealthTimelinePointsMock,
  createInvestmentValueTimelineAggregatePoints:
    createInvestmentTimelinePointsMock,
  createProfileWealthTimelineAggregatePoints:
    createProfileWealthTimelinePointsMock,
  deserializeAccountWealthTimelineAggregatePoints:
    deserializeAccountWealthTimelinePointsMock,
  deserializeInvestmentValueTimelineAggregatePoints:
    deserializeInvestmentTimelinePointsMock,
}));

jest.mock('./portfolio-performance', () => ({
  calculatePortfolioInvestmentValueTimeline:
    calculateInvestmentValueTimelineMock,
}));

jest.mock('./portfolio-valuations', () => ({
  calculatePortfolioAccountValuationTimeline: jest.fn(() => [
    {
      cashBalance: '0.00',
      positionValueTotal: '120.00',
      positions: [],
      totalValue: '120.00',
      valuationCoverage: {
        isComplete: true,
        totalPositionsCount: 0,
        valuedPositionsCount: 0,
      },
      valuedAt: new Date(),
    },
  ]),
  calculatePortfolioWealthValuationTimeline: jest.fn(() => [
    { accounts: [], totalValue: '120.00', valuedAt: new Date() },
  ]),
}));

jest.mock('./portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfile: findAccountMock,
  listPrismaActivePortfolioAccountsByProfileId: listAccountsMock,
}));

jest.mock('./portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByAccountIdForProfile: listPositionsMock,
}));

jest.mock('./portfolio-corporate-action-repository', () => ({
  listPrismaPortfolioCorporateActionsByAccountIdForProfile: jest.fn(
    async () => [],
  ),
}));

jest.mock('./portfolio-transaction-repository', () => ({
  listPrismaPortfolioCalculationTransactionsByAccountIdForProfile:
    listTransactionsMock,
}));

jest.mock('./portfolio-valuation-repository', () => ({
  listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile:
    listValuationsMock,
}));

jest.mock('./tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByAccountIdForProfile: listTaxLotsMock,
}));

describe('portfolio analytics aggregate rebuild', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    findProfileTaxSettingsMock.mockResolvedValue(createProfileTaxSettings());
    findAccountMock.mockResolvedValue(createAccount('account-1'));
    listAccountsMock.mockResolvedValue([createAccount('account-1')]);
    listPositionsMock.mockResolvedValue([]);
    listTransactionsMock.mockResolvedValue([]);
    listValuationsMock.mockResolvedValue([]);
    listTaxLotsMock.mockResolvedValue([]);
    calculateAccountMock.mockReturnValue(createAccountAggregate('account-1'));
    calculateProfileMock.mockReturnValue(createProfileAggregate());
    createAccountWealthTimelinePointsMock.mockReturnValue([
      {
        periodKey: '2026-06-01',
        value: { valuedAt: '2026-06-01T00:00:00.000Z' },
      },
    ]);
    createInvestmentTimelinePointsMock.mockReturnValue([
      {
        periodKey: '2026-06-01',
        value: { valuedAt: '2026-06-01T00:00:00.000Z' },
      },
    ]);
    createProfileWealthTimelinePointsMock.mockReturnValue([
      {
        periodKey: '2026-06-01',
        value: { valuedAt: '2026-06-01T00:00:00.000Z' },
      },
    ]);
    deserializeAccountWealthTimelinePointsMock.mockReturnValue([]);
    deserializeInvestmentTimelinePointsMock.mockReturnValue([]);
    calculateInvestmentValueTimelineFromAccountTimelinesMock.mockReturnValue([
      { investedValue: '100.00', totalValue: '120.00', valuedAt: new Date() },
    ]);
    listAccountTimelineRowsByProfileMock.mockResolvedValue([]);
    calculateInvestmentValueTimelineMock.mockReturnValue([
      { investedValue: '100.00', totalValue: '120.00', valuedAt: new Date() },
    ]);
    replaceAccountTimelineMock.mockResolvedValue(true);
    replaceProfileTimelineMock.mockResolvedValue(undefined);
    listAccountAggregateCoverageMock.mockResolvedValue({
      activeAccountIds: ['account-1'],
      aggregates: [createAccountAggregate('account-1')],
    });
    upsertAccountMock.mockResolvedValue({});
    upsertProfileMock.mockResolvedValue({});
  });

  it('rebuilds one scoped account aggregate idempotently through upsert', async () => {
    const { rebuildPortfolioAccountAnalyticsAggregate } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      rebuildPortfolioAccountAnalyticsAggregate({
        accountId: 'account-1',
        profileId: 'profile-1',
        reason: 'owner-admin',
      }),
    ).resolves.toMatchObject({
      accountId: 'account-1',
      ok: true,
      status: 'FRESH',
    });

    expect(findAccountMock).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(upsertAccountMock).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    );
    expect(replaceAccountTimelineMock).toHaveBeenCalledTimes(2);
  });

  it('marks the account failed when source history loading fails', async () => {
    const error = new Error('row limit exceeded');
    listTransactionsMock.mockRejectedValueOnce(error);
    const { rebuildPortfolioAccountAnalyticsAggregate } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      rebuildPortfolioAccountAnalyticsAggregate({
        accountId: 'account-1',
        profileId: 'profile-1',
        reason: 'owner-admin',
      }),
    ).resolves.toMatchObject({
      accountId: 'account-1',
      ok: false,
      status: 'FAILED',
    });

    expect(markAccountFailedMock).toHaveBeenCalledWith({
      generation: 'claim',
      error: 'Portfolio analytics rebuild failed: Error',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(upsertAccountMock).not.toHaveBeenCalled();
  });

  it('marks the profile failed when any account rebuild fails', async () => {
    listAccountsMock.mockResolvedValueOnce([
      createAccount('account-1'),
      createAccount('account-2'),
    ]);
    findAccountMock.mockResolvedValueOnce(createAccount('account-1'));
    findAccountMock.mockResolvedValueOnce(createAccount('account-2'));
    calculateAccountMock.mockReturnValueOnce(
      createAccountAggregate('account-1'),
    );
    calculateAccountMock.mockImplementationOnce(() => {
      throw new Error('bad account');
    });
    const { rebuildPortfolioProfileAnalyticsAggregate } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      rebuildPortfolioProfileAnalyticsAggregate({
        profileId: 'profile-1',
        reason: 'owner-admin',
      }),
    ).resolves.toMatchObject({
      accountsFailed: 1,
      accountsRebuilt: 1,
      ok: false,
      status: 'FAILED',
    });

    expect(markProfileFailedMock).toHaveBeenCalledWith({
      generation: 'claim',
      error: 'At least one account aggregate rebuild failed.',
      profileId: 'profile-1',
    });
    expect(upsertProfileMock).not.toHaveBeenCalled();
  });

  it('processes global rebuilds sequentially by profile', async () => {
    listProfileIdsMock.mockResolvedValueOnce(['profile-1', 'profile-2']);
    const { rebuildAllPortfolioAnalyticsAggregates } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      rebuildAllPortfolioAnalyticsAggregates({ reason: 'owner-admin' }),
    ).resolves.toMatchObject({
      failedProfiles: 0,
      ok: true,
      profilesProcessed: 2,
      profilesRebuilt: 2,
    });

    expect(listAccountsMock.mock.calls.map(([profileId]) => profileId)).toEqual(
      expect.arrayContaining(['profile-1', 'profile-2']),
    );
  });

  it('recomputes touched accounts and the profile from existing fresh coverage', async () => {
    const { recomputePortfolioAnalyticsForTouchedAccounts } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForTouchedAccounts({
        accountIds: ['account-1', 'account-1', ''],
        profileId: 'profile-1',
        reason: 'mutation',
      }),
    ).resolves.toMatchObject({
      accountsFailed: 0,
      accountsTouched: 1,
      ok: true,
      profileStatus: 'FRESH',
    });

    expect(findAccountMock).toHaveBeenCalledTimes(1);
    expect(listAccountAggregateCoverageMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
    });
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: 'profile-1',
      }),
    );
    expect(calculateInvestmentValueTimelineMock).toHaveBeenLastCalledWith(
      [
        expect.objectContaining({
          accountKind: 'CTO',
          positions: [],
          transactions: [],
          valuationSnapshots: [],
        }),
      ],
      { maxTimelinePoints: 80 },
    );
    expect(
      calculateInvestmentValueTimelineFromAccountTimelinesMock,
    ).toHaveBeenCalled();
  });

  it('does not reload every profile account history for profile investment timelines during touched recompute', async () => {
    listAccountsMock.mockResolvedValue([
      createAccount('account-1'),
      createAccount('account-2'),
    ]);
    findAccountMock.mockResolvedValueOnce(createAccount('account-1'));
    listAccountAggregateCoverageMock.mockResolvedValueOnce({
      activeAccountIds: ['account-1', 'account-2'],
      aggregates: [
        createAccountAggregate('account-1'),
        createAccountAggregate('account-2'),
      ],
    });
    listAccountTimelineRowsByProfileMock
      .mockResolvedValueOnce([
        {
          portfolioAccountId: 'account-1',
          value: {
            totalValue: '120.00',
            valuedAt: '2026-06-01T00:00:00.000Z',
          },
        },
        {
          portfolioAccountId: 'account-2',
          value: {
            totalValue: '240.00',
            valuedAt: '2026-06-01T00:00:00.000Z',
          },
        },
      ])
      .mockResolvedValueOnce([
        {
          portfolioAccountId: 'account-1',
          value: {
            investedValue: '100.00',
            totalValue: '120.00',
            valuedAt: '2026-06-01T00:00:00.000Z',
          },
        },
        {
          portfolioAccountId: 'account-2',
          value: {
            investedValue: '200.00',
            totalValue: '240.00',
            valuedAt: '2026-06-01T00:00:00.000Z',
          },
        },
      ]);
    const { recomputePortfolioAnalyticsForTouchedAccounts } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForTouchedAccounts({
        accountIds: ['account-1'],
        profileId: 'profile-1',
        reason: 'mutation',
      }),
    ).resolves.toMatchObject({
      ok: true,
      profileStatus: 'FRESH',
    });

    expect(listPositionsMock).toHaveBeenCalledTimes(1);
    expect(listValuationsMock).toHaveBeenCalledTimes(1);
    expect(
      calculateInvestmentValueTimelineFromAccountTimelinesMock,
    ).toHaveBeenCalledWith([
      { timeline: expect.any(Array) },
      { timeline: expect.any(Array) },
    ]);
  });

  it('falls back to the missing account history instead of failing the profile when timelines are missing', async () => {
    listAccountAggregateCoverageMock.mockResolvedValueOnce({
      activeAccountIds: ['account-1'],
      aggregates: [
        {
          ...createAccountAggregate('account-1'),
          latestTotalValue: '120.00',
        },
      ],
    });
    listAccountTimelineRowsByProfileMock.mockResolvedValueOnce([]);
    const { recomputePortfolioAnalyticsForTouchedAccounts } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForTouchedAccounts({
        accountIds: ['account-1'],
        profileId: 'profile-1',
        reason: 'mutation',
      }),
    ).resolves.toMatchObject({
      ok: true,
      profileStatus: 'FRESH',
    });

    expect(listPositionsMock).toHaveBeenCalledTimes(2);
    expect(listTransactionsMock).toHaveBeenCalledTimes(3);
    expect(listValuationsMock).toHaveBeenCalledTimes(2);
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: 'profile-1',
      }),
    );
  });

  it('rebuilds all active account aggregates after profile tax settings change', async () => {
    listAccountsMock.mockResolvedValueOnce([
      createAccount('account-1'),
      createAccount('account-2'),
    ]);
    findAccountMock
      .mockResolvedValueOnce(createAccount('account-1'))
      .mockResolvedValueOnce(createAccount('account-2'));
    calculateAccountMock
      .mockReturnValueOnce(createAccountAggregate('account-1'))
      .mockReturnValueOnce(createAccountAggregate('account-2'));
    const { recomputePortfolioAnalyticsForProfileTaxSettingsChange } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForProfileTaxSettingsChange({
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      accountsFailed: 0,
      accountsRebuilt: 2,
      ok: true,
      profileStatus: 'FRESH',
    });

    expect(findAccountMock).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(findAccountMock).toHaveBeenCalledWith('profile-1', 'account-2');
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: 'profile-1',
      }),
    );
  });

  it('marks the profile failed when touched recompute cannot produce a fresh account aggregate', async () => {
    listTransactionsMock.mockRejectedValueOnce(new Error('row limit exceeded'));
    const { recomputePortfolioAnalyticsForTouchedAccounts } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForTouchedAccounts({
        accountIds: ['account-1'],
        profileId: 'profile-1',
        reason: 'mutation',
      }),
    ).resolves.toMatchObject({
      accountsFailed: 1,
      accountsTouched: 1,
      ok: false,
      profileStatus: 'FAILED',
    });

    expect(markAccountFailedMock).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    );
    expect(markProfileFailedMock).toHaveBeenCalledWith({
      generation: 'claim',
      error: 'At least one touched account aggregate recompute failed.',
      profileId: 'profile-1',
    });
    expect(upsertProfileMock).not.toHaveBeenCalled();
  });

  it('returns a failed recompute result instead of throwing when account setup fails', async () => {
    findProfileTaxSettingsMock.mockRejectedValueOnce(
      new Error('database unavailable'),
    );
    const { recomputePortfolioAnalyticsForTouchedAccounts } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForTouchedAccounts({
        accountIds: ['account-1'],
        profileId: 'profile-1',
        reason: 'mutation',
      }),
    ).resolves.toMatchObject({
      accountsFailed: 1,
      accountsTouched: 1,
      ok: false,
      profileStatus: 'FAILED',
    });

    expect(markAccountFailedMock).toHaveBeenCalledWith({
      generation: 'claim',
      error: 'Portfolio analytics rebuild failed: Error',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(markProfileFailedMock).toHaveBeenCalledWith({
      generation: 'claim',
      error: 'At least one touched account aggregate recompute failed.',
      profileId: 'profile-1',
    });
  });

  it('marks the profile failed when another active account aggregate is stale or absent', async () => {
    listAccountAggregateCoverageMock.mockResolvedValueOnce({
      activeAccountIds: ['account-1', 'account-2'],
      aggregates: [createAccountAggregate('account-1')],
    });
    const { recomputePortfolioAnalyticsForTouchedAccounts } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForTouchedAccounts({
        accountIds: ['account-1'],
        profileId: 'profile-1',
        reason: 'mutation',
      }),
    ).resolves.toMatchObject({
      accountsFailed: 0,
      accountsTouched: 1,
      ok: false,
      profileStatus: 'FAILED',
    });

    expect(markProfileFailedMock).toHaveBeenCalledWith({
      generation: 'claim',
      error: 'At least one active account aggregate is missing or stale.',
      profileId: 'profile-1',
    });
    expect(upsertProfileMock).not.toHaveBeenCalled();
  });

  it('recomputes the profile when a touched deleted account is no longer active', async () => {
    findAccountMock.mockResolvedValueOnce(null);
    listAccountAggregateCoverageMock.mockResolvedValueOnce({
      activeAccountIds: [],
      aggregates: [],
    });
    const { recomputePortfolioAnalyticsForTouchedAccounts } =
      await import('./portfolio-analytics-aggregate-rebuild');

    await expect(
      recomputePortfolioAnalyticsForTouchedAccounts({
        accountIds: ['account-1'],
        profileId: 'profile-1',
        reason: 'mutation',
      }),
    ).resolves.toMatchObject({
      accountsFailed: 0,
      accountsTouched: 1,
      ok: true,
      profileStatus: 'FRESH',
    });

    expect(markAccountFailedMock).not.toHaveBeenCalled();
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: 'profile-1',
      }),
    );
  });
});

function createProfileTaxSettings() {
  return {
    id: 'profile-1',
    taxCapitalLossCarryforwardAmount: null,
    taxCapitalLossCarryforwardTaxYear: null,
    taxCapitalLossCarryforwards: [],
    taxHouseholdStatus: null,
    taxMarginalIncomeRate: null,
  };
}

function createAccount(id: string) {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id,
    institution: null,
    isArchived: false,
    kind: 'CTO',
    name: id,
    openedAt: null,
    perAnnuityStartAge: null,
    perAnnuityType: null,
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createAccountAggregate(portfolioAccountId: string) {
  return {
    annualPerformance: null,
    cashBalance: '0.00',
    feesTotal: '0.00',
    incomeTotal: '0.00',
    latestPositionValue: null,
    latestTotalValue: null,
    latestValuedAt: null,
    netCashContributions: '0.00',
    portfolioAccountId,
    taxTrackingSummary: null,
    unrealizedGainLossAmount: null,
    unrealizedGainLossRate: null,
    unrealizedGainTaxTrackingSummary: null,
  };
}

function createProfileAggregate() {
  return {
    annualPerformance: null,
    cashBalance: '0.00',
    feesTotal: '0.00',
    incomeTotal: '0.00',
    latestPositionValue: null,
    latestTotalValue: null,
    latestValuedAt: null,
    netCashContributions: '0.00',
    taxTrackingSummary: null,
    unrealizedGainLossAmount: null,
    unrealizedGainLossRate: null,
    unrealizedGainTaxTrackingSummary: null,
  };
}
