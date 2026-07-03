/**
 * @jest-environment node
 */

import { describe, expect, it, jest } from '@jest/globals';

const portfolioPositionFindManyMock = jest.fn();
const portfolioTransactionFindManyMock = jest.fn();
const portfolioValuationSnapshotFindManyMock = jest.fn();
const transactionMock = {
  $queryRaw: jest.fn(),
  portfolioAccount: {
    create: jest.fn(),
    deleteMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  portfolioTermDepositContract: {
    create: jest.fn(),
    deleteMany: jest.fn(),
    upsert: jest.fn(),
  },
  portfolioPosition: {
    count: jest.fn(),
    create: jest.fn(),
  },
  portfolioTransaction: {
    count: jest.fn(),
  },
  portfolioValuationSnapshot: {
    count: jest.fn(),
    upsert: jest.fn(),
  },
};
const prismaTransactionMock = jest.fn();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: prismaTransactionMock,
    portfolioPosition: {
      findMany: portfolioPositionFindManyMock,
    },
    portfolioTransaction: {
      findMany: portfolioTransactionFindManyMock,
    },
    portfolioValuationSnapshot: {
      findMany: portfolioValuationSnapshotFindManyMock,
    },
  },
}));

describe('portfolio account repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prismaTransactionMock.mockImplementation(async (callback: unknown) => {
      if (Array.isArray(callback)) {
        return Promise.all(callback);
      }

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
    transactionMock.portfolioAccount.findFirst.mockResolvedValue({
      id: 'account-1',
      name: 'Compte à terme',
      kind: 'TERM_DEPOSIT',
      institution: 'Banque',
      openedAt: new Date('2026-01-15T00:00:00.000Z'),
      perAnnuityStartAge: null,
      perAnnuityType: null,
      perContributionDeductibility: null,
      perDeductedContributionShareBps: null,
      taxExitMode: null,
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      termDepositContract: {
        annualGrossRateBps: 325,
        earlyWithdrawalTerms: null,
        interestPaymentDetails: null,
        interestPaymentFrequency: 'AT_MATURITY',
        maturityDate: new Date('2028-01-15T00:00:00.000Z'),
        principalAmount: {
          toFixed: () => '10000.00',
        },
      },
    } as never);
    transactionMock.portfolioAccount.update.mockResolvedValue({} as never);
    transactionMock.portfolioTermDepositContract.deleteMany.mockResolvedValue({
      count: 0,
    } as never);
    transactionMock.portfolioTermDepositContract.upsert.mockResolvedValue(
      {} as never,
    );
    portfolioPositionFindManyMock.mockResolvedValue([] as never);
    portfolioTransactionFindManyMock.mockResolvedValue([] as never);
    portfolioValuationSnapshotFindManyMock.mockResolvedValue([] as never);
    transactionMock.portfolioAccount.create.mockResolvedValue({
      id: 'account-1',
      name: 'Compte à terme',
      kind: 'TERM_DEPOSIT',
      institution: 'Banque',
      openedAt: new Date('2026-01-15T00:00:00.000Z'),
      perAnnuityStartAge: null,
      perAnnuityType: null,
      perContributionDeductibility: null,
      perDeductedContributionShareBps: null,
      taxExitMode: null,
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      termDepositContract: null,
    } as never);
    transactionMock.portfolioTermDepositContract.create.mockResolvedValue(
      {} as never,
    );
    transactionMock.portfolioPosition.create.mockResolvedValue({
      id: 'position-1',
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

  it('ignores valuation snapshots whose position relation is no longer available', async () => {
    portfolioValuationSnapshotFindManyMock.mockResolvedValueOnce([
      { portfolioPosition: { portfolioAccountId: 'account-1' } },
      { portfolioPosition: null },
    ] as never);

    const { countPrismaPortfolioAccountsDeletionBlockingData } =
      await import('./portfolio-account-repository');

    await expect(
      countPrismaPortfolioAccountsDeletionBlockingData([
        { id: 'account-1', kind: 'PEA' },
      ]),
    ).resolves.toEqual(new Map([['account-1', 1]]));
  });

  it('creates term deposit contract and default balance position with the account', async () => {
    const { createPrismaPortfolioAccount } =
      await import('./portfolio-account-repository');

    await expect(
      createPrismaPortfolioAccount({
        profileId: 'profile-1',
        currency: 'EUR',
        kind: 'TERM_DEPOSIT',
        name: 'Compte à terme',
        institution: 'Banque',
        openedAt: new Date('2026-01-15T00:00:00.000Z'),
        termDepositContract: {
          annualGrossRateBps: 325,
          earlyWithdrawalTerms: null,
          interestPaymentDetails: 'Chaque trimestre',
          interestPaymentFrequency: 'OTHER',
          maturityDate: new Date('2028-01-15T00:00:00.000Z'),
          principalAmount: '10000.00',
        },
      }),
    ).resolves.toMatchObject({
      id: 'account-1',
    });

    expect(
      transactionMock.portfolioTermDepositContract.create,
    ).toHaveBeenCalledWith({
      data: {
        portfolioAccountId: 'account-1',
        principalAmount: '10000.00',
        annualGrossRateBps: 325,
        maturityDate: new Date('2028-01-15T00:00:00.000Z'),
        interestPaymentFrequency: 'OTHER',
        interestPaymentDetails: 'Chaque trimestre',
        earlyWithdrawalTerms: null,
      },
    });
    expect(transactionMock.portfolioPosition.create).toHaveBeenCalledWith({
      data: {
        assetType: 'CASH',
        isArchived: false,
        label: 'Solde',
        portfolioAccountId: 'account-1',
      },
      select: { id: true },
    });
    expect(
      transactionMock.portfolioValuationSnapshot.upsert,
    ).not.toHaveBeenCalled();
  });

  it('upserts term deposit contract conditions when updating an account', async () => {
    const { updatePrismaPortfolioAccount } =
      await import('./portfolio-account-repository');

    await expect(
      updatePrismaPortfolioAccount({
        accountId: 'account-1',
        profileId: 'profile-1',
        kind: 'TERM_DEPOSIT',
        name: 'Compte à terme',
        institution: 'Banque',
        openedAt: new Date('2026-01-15T00:00:00.000Z'),
        termDepositContract: {
          annualGrossRateBps: 325,
          earlyWithdrawalTerms: null,
          interestPaymentDetails: null,
          interestPaymentFrequency: 'AT_MATURITY',
          maturityDate: new Date('2028-01-15T00:00:00.000Z'),
          principalAmount: '10000.00',
        },
      }),
    ).resolves.toMatchObject({
      id: 'account-1',
      termDepositContract: {
        principalAmount: '10000.00',
      },
    });

    expect(
      transactionMock.portfolioTermDepositContract.upsert,
    ).toHaveBeenCalledWith({
      where: {
        portfolioAccountId: 'account-1',
      },
      create: {
        portfolioAccountId: 'account-1',
        principalAmount: '10000.00',
        annualGrossRateBps: 325,
        maturityDate: new Date('2028-01-15T00:00:00.000Z'),
        interestPaymentFrequency: 'AT_MATURITY',
        interestPaymentDetails: null,
        earlyWithdrawalTerms: null,
      },
      update: {
        principalAmount: '10000.00',
        annualGrossRateBps: 325,
        maturityDate: new Date('2028-01-15T00:00:00.000Z'),
        interestPaymentFrequency: 'AT_MATURITY',
        interestPaymentDetails: null,
        earlyWithdrawalTerms: null,
      },
    });
  });
});
