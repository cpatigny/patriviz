/**
 * @jest-environment node
 */

import { describe, expect, it, jest } from '@jest/globals';

const transactionMock = {
  $queryRaw: jest.fn(),
  portfolioAccount: {
    deleteMany: jest.fn(),
  },
  portfolioPosition: {
    count: jest.fn(),
  },
  portfolioTransaction: {
    count: jest.fn(),
  },
  portfolioValuationSnapshot: {
    count: jest.fn(),
  },
};
const prismaTransactionMock = jest.fn();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: prismaTransactionMock,
  },
}));

describe('portfolio account repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prismaTransactionMock.mockImplementation(async (callback: unknown) => {
      const transactionCallback = callback as (
        transaction: typeof transactionMock,
      ) => Promise<unknown>;

      return transactionCallback(transactionMock);
    });
    transactionMock.$queryRaw.mockResolvedValue([
      {
        id: 'account-1',
        kind: 'PEA',
      },
    ] as never);
    transactionMock.portfolioPosition.count.mockResolvedValue(0 as never);
    transactionMock.portfolioTransaction.count.mockResolvedValue(0 as never);
    transactionMock.portfolioValuationSnapshot.count.mockResolvedValue(
      0 as never,
    );
    transactionMock.portfolioAccount.deleteMany.mockResolvedValue({
      count: 1,
    } as never);
  });

  it('locks the archived account before checking linked data and deleting it', async () => {
    const { deletePrismaPortfolioAccount } =
      await import('./portfolio-account-repository');

    await expect(
      deletePrismaPortfolioAccount({
        accountId: 'account-1',
        confirmationName: 'Compte archive',
        profileId: 'profile-1',
      }),
    ).resolves.toBe(true);

    expect(transactionMock.$queryRaw).toHaveBeenCalledTimes(1);
    expect(transactionMock.portfolioAccount.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'account-1',
        isArchived: true,
        profileId: 'profile-1',
      },
    });
  });

  it('does not delete when the archived account lock no longer finds a row', async () => {
    transactionMock.$queryRaw.mockResolvedValueOnce([] as never);
    const { deletePrismaPortfolioAccount } =
      await import('./portfolio-account-repository');

    await expect(
      deletePrismaPortfolioAccount({
        accountId: 'account-1',
        confirmationName: 'Compte archive',
        profileId: 'profile-1',
      }),
    ).resolves.toBe(false);

    expect(transactionMock.portfolioPosition.count).not.toHaveBeenCalled();
    expect(transactionMock.portfolioAccount.deleteMany).not.toHaveBeenCalled();
  });
});
