import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const findProfileTaxSettingsMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listProfileIdsMock = jest.fn<(...args: unknown[]) => Promise<string[]>>();
const markAccountFailedMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const markProfileFailedMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertAccountMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertProfileMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const calculateAccountMock = jest.fn<(...args: unknown[]) => unknown>();
const calculateProfileMock = jest.fn<(...args: unknown[]) => unknown>();
const findAccountMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listAccountsMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listPositionsMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listTransactionsMock =
  jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listValuationsMock =
  jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const listTaxLotsMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const writeServerLogMock = jest.fn<(...args: unknown[]) => void>();

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

jest.mock('./portfolio-analytics-aggregate-repository', () => ({
  findPrismaPortfolioAnalyticsAggregateProfileTaxSettings:
    findProfileTaxSettingsMock,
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

jest.mock('./portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfile: findAccountMock,
  listPrismaActivePortfolioAccountsByProfileId: listAccountsMock,
}));

jest.mock('./portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByAccountIdForProfile: listPositionsMock,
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

    expect(listAccountsMock).toHaveBeenNthCalledWith(1, 'profile-1');
    expect(listAccountsMock).toHaveBeenNthCalledWith(2, 'profile-2');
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
