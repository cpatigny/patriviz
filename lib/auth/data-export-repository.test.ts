import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const userFindFirstMock = jest.fn<(input: unknown) => Promise<unknown>>();
const profileFindFirstMock = jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioAccountFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioPositionFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioValuationSnapshotFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioTaxImportBatchFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioTaxImportRowFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioTaxLotFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioTransactionFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction(run: (tx: unknown) => unknown) {
      return run(this);
    },
    portfolioCorporateAction: { findMany: async () => [{ id: 'split-1' }] },
    portfolioAccount: {
      findMany: portfolioAccountFindManyMock,
    },
    portfolioPosition: {
      findMany: portfolioPositionFindManyMock,
    },
    portfolioTaxImportBatch: {
      findMany: portfolioTaxImportBatchFindManyMock,
    },
    portfolioTaxImportRow: {
      findMany: portfolioTaxImportRowFindManyMock,
    },
    portfolioTaxLot: {
      findMany: portfolioTaxLotFindManyMock,
    },
    portfolioTransaction: {
      findMany: portfolioTransactionFindManyMock,
    },
    portfolioValuationSnapshot: {
      findMany: portfolioValuationSnapshotFindManyMock,
    },
    profile: {
      findFirst: profileFindFirstMock,
    },
    user: {
      findFirst: userFindFirstMock,
    },
  },
}));

describe('findProfileDataExport', () => {
  beforeEach(() => {
    userFindFirstMock.mockReset();
    profileFindFirstMock.mockReset();
    portfolioAccountFindManyMock.mockReset();
    portfolioPositionFindManyMock.mockReset();
    portfolioValuationSnapshotFindManyMock.mockReset();
    portfolioTaxImportBatchFindManyMock.mockReset();
    portfolioTaxImportRowFindManyMock.mockReset();
    portfolioTaxLotFindManyMock.mockReset();
    portfolioTransactionFindManyMock.mockReset();
    portfolioPositionFindManyMock.mockResolvedValue([]);
    portfolioValuationSnapshotFindManyMock.mockResolvedValue([]);
    portfolioTaxImportBatchFindManyMock.mockResolvedValue([]);
    portfolioTaxImportRowFindManyMock.mockResolvedValue([]);
    portfolioTaxLotFindManyMock.mockResolvedValue([]);
    portfolioTransactionFindManyMock.mockResolvedValue([]);
  });

  it('loads export data through scoped profile queries and paged child collections', async () => {
    userFindFirstMock.mockResolvedValue({
      accounts: [
        {
          provider: 'google',
          providerAccountId: 'google-owner-id',
          type: 'oauth',
        },
      ],
      email: 'owner@example.com',
      emailVerified: null,
      id: 'user-1',
      image: null,
      name: 'Owner',
      role: 'USER',
    });
    profileFindFirstMock.mockResolvedValue({
      displayName: 'Owner',
      id: 'profile-1',
      taxCapitalLossCarryforwards: [],
    });
    portfolioAccountFindManyMock.mockResolvedValue([
      {
        id: 'account-1',
        name: 'Owner PEA',
      },
    ]);
    portfolioPositionFindManyMock.mockResolvedValue([
      { id: 'position-1', label: 'Owner CW8' },
    ]);
    portfolioValuationSnapshotFindManyMock.mockResolvedValue([
      { id: 'valuation-1', portfolioPositionId: 'position-1', value: 123 },
    ]);
    portfolioTransactionFindManyMock.mockResolvedValue([
      { id: 'transaction-1', description: 'Owner deposit' },
    ]);

    const { findProfileDataExport } = await import('./data-export-repository');

    await expect(
      findProfileDataExport({
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toMatchObject({
      profile: {
        id: 'profile-1',
        portfolioAccounts: [
          {
            id: 'account-1',
            name: 'Owner PEA',
            positions: [
              {
                id: 'position-1',
                valuationSnapshots: [{ id: 'valuation-1' }],
              },
            ],
            corporateActions: [{ id: 'split-1' }],
            transactions: [{ id: 'transaction-1' }],
          },
        ],
      },
      schemaVersion: 2,
      user: {
        email: 'owner@example.com',
        id: 'user-1',
      },
    });

    expect(portfolioTransactionFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { executedAt: 'asc' },
          { intradayOrder: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
        select: expect.objectContaining({
          intradayOrder: true,
          corporateActionId: true,
        }),
      }),
    );
    expect(portfolioAccountFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          termDepositContract: expect.anything(),
        }),
      }),
    );
    expect(userFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          id: 'user-1',
          profileId: 'profile-1',
        },
      }),
    );
    expect(profileFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          id: 'profile-1',
        },
      }),
    );
    expect(portfolioAccountFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 500,
        where: { profileId: 'profile-1' },
      }),
    );
    expect(portfolioPositionFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 500,
        where: { portfolioAccountId: 'account-1' },
      }),
    );
  });

  it('keeps reading pages until a partial page is returned', async () => {
    userFindFirstMock.mockResolvedValue({ id: 'user-1' });
    profileFindFirstMock.mockResolvedValue({ id: 'profile-1' });
    portfolioAccountFindManyMock
      .mockResolvedValueOnce(
        Array.from({ length: 500 }, (_, index) => ({
          id: `account-${index}`,
        })),
      )
      .mockResolvedValueOnce([{ id: 'account-500' }]);

    const { findProfileDataExport } = await import('./data-export-repository');

    const result = await findProfileDataExport({
      profileId: 'profile-1',
      userId: 'user-1',
    });

    expect(result?.profile.portfolioAccounts).toHaveLength(501);
    expect(result?.profile.portfolioAccounts.at(-1)).toMatchObject({
      id: 'account-500',
    });
    expect(portfolioAccountFindManyMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        skip: 500,
        take: 500,
      }),
    );
  });

  it('returns null when the requested user is not linked to the requested profile', async () => {
    userFindFirstMock.mockResolvedValue(null);
    profileFindFirstMock.mockResolvedValue({
      displayName: 'Owner',
      id: 'profile-1',
    });

    const { findProfileDataExport } = await import('./data-export-repository');

    await expect(
      findProfileDataExport({
        profileId: 'profile-1',
        userId: 'other-user',
      }),
    ).resolves.toBeNull();
    expect(portfolioAccountFindManyMock).not.toHaveBeenCalled();
  });
});
