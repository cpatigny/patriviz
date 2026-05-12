import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TAX_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type * as PortfolioTaxImportRepositoryModule from './portfolio-tax-import-repository';

jest.mock('server-only', () => ({}));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(),
    portfolioTaxImportBatch: {
      findMany: jest.fn(),
    },
  },
}));

const { prisma } = jest.requireMock('@/lib/prisma') as {
  prisma: {
    $transaction: jest.MockedFunction<TransactionMock>;
    portfolioTaxImportBatch: {
      findMany: jest.MockedFunction<FindManyMock>;
    };
  };
};
const {
  createPrismaPortfolioTaxImportBatch,
  listPrismaPortfolioTaxImportBatchesByProfileId,
} = jest.requireActual<typeof PortfolioTaxImportRepositoryModule>(
  './portfolio-tax-import-repository',
);

type CreateBatchMock = (args: unknown) => Promise<unknown>;
type FindFirstMock = (args: unknown) => Promise<{ id: string } | null>;
type FindManyMock = (args: unknown) => Promise<unknown[]>;
type TransactionMock = (
  callback: (client: unknown) => unknown,
) => Promise<unknown>;

describe('portfolio tax import repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a profile-scoped import batch with staged rows', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce({ id: 'account-1' }),
      },
      portfolioTaxImportBatch: {
        create: (
          jest.fn() as jest.MockedFunction<CreateBatchMock>
        ).mockResolvedValueOnce(createBatchRow()),
      },
    };

    prisma.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioTaxImportBatch({
        fileName: 'crypto.csv',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        metadata: { parser: 'crypto-v1' },
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rows: [
          {
            normalizedData: { amount: '1000.00' },
            rawData: { Montant: '1000,00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
      }),
    ).resolves.toMatchObject({
      fileName: 'crypto.csv',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
      portfolioAccountId: 'account-1',
      rowCount: 1,
      status: 'STAGED',
    });
    expect(transaction.portfolioAccount.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'account-1',
          isArchived: false,
          profileId: 'profile-1',
        }),
      }),
    );
    expect(transaction.portfolioTaxImportBatch.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fileName: 'crypto.csv',
          rowCount: 1,
          rows: {
            create: [
              {
                errorMessage: null,
                normalizedData: { amount: '1000.00' },
                rawData: { Montant: '1000,00' },
                rowIndex: 1,
                status: 'READY',
              },
            ],
          },
        }),
      }),
    );
  });

  it('does not create a batch for an inaccessible account', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce(null),
      },
      portfolioTaxImportBatch: {
        create: jest.fn() as jest.MockedFunction<CreateBatchMock>,
      },
    };

    prisma.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioTaxImportBatch({
        kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rows: [],
      }),
    ).resolves.toBeNull();
    expect(transaction.portfolioTaxImportBatch.create).not.toHaveBeenCalled();
  });

  it('lists profile import batches newest first', async () => {
    prisma.portfolioTaxImportBatch.findMany.mockResolvedValueOnce([
      createBatchRow(),
    ]);

    await expect(
      listPrismaPortfolioTaxImportBatchesByProfileId('profile-1'),
    ).resolves.toMatchObject([{ id: 'batch-1', profileId: 'profile-1' }]);
    expect(prisma.portfolioTaxImportBatch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'desc' },
        where: { profileId: 'profile-1' },
      }),
    );
  });
});

function createBatchRow() {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'crypto.csv',
    id: 'batch-1',
    kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: 1,
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}
