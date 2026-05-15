import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TAX_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type * as PortfolioTaxImportRepositoryModule from './portfolio-tax-import-repository';

jest.mock('server-only', () => ({}));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(),
    portfolioTaxImportBatch: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    portfolioTaxImportRow: {
      updateMany: jest.fn(),
    },
  },
}));

const { prisma } = jest.requireMock('@/lib/prisma') as {
  prisma: {
    $transaction: jest.MockedFunction<TransactionMock>;
    portfolioTaxImportBatch: {
      findFirst: jest.MockedFunction<FindFirstBatchMock>;
      findMany: jest.MockedFunction<FindManyMock>;
      updateMany: jest.MockedFunction<UpdateManyMock>;
    };
    portfolioTaxImportRow: {
      updateMany: jest.MockedFunction<UpdateManyMock>;
    };
  };
};
const {
  createPrismaPortfolioTaxImportBatch,
  getPrismaPortfolioTaxImportBatchWithRowsForProfile,
  listPrismaPortfolioTaxImportBatchesByAccountIdForProfile,
  listPrismaPortfolioTaxImportBatchesByProfileId,
  updatePrismaPortfolioTaxImportBatchStatus,
  updatePrismaPortfolioTaxImportRowsStatus,
} = jest.requireActual<typeof PortfolioTaxImportRepositoryModule>(
  './portfolio-tax-import-repository',
);

type CreateBatchMock = (args: unknown) => Promise<unknown>;
type FindFirstBatchMock = (args: unknown) => Promise<unknown>;
type FindFirstMock = (args: unknown) => Promise<{ id: string } | null>;
type FindManyMock = (args: unknown) => Promise<unknown[]>;
type TransactionMock = (
  callback: (client: unknown) => unknown,
) => Promise<unknown>;
type UpdateManyMock = (args: unknown) => Promise<{ count: number }>;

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

  it('lists active account import batches for one profile', async () => {
    prisma.portfolioTaxImportBatch.findMany.mockResolvedValueOnce([
      createBatchRow(),
    ]);

    await expect(
      listPrismaPortfolioTaxImportBatchesByAccountIdForProfile({
        accountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject([{ id: 'batch-1', profileId: 'profile-1' }]);
    expect(prisma.portfolioTaxImportBatch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          portfolioAccountId: 'account-1',
          portfolioAccount: expect.objectContaining({
            isArchived: false,
            profileId: 'profile-1',
          }),
          profileId: 'profile-1',
        }),
      }),
    );
  });

  it('loads one profile import batch with rows', async () => {
    prisma.portfolioTaxImportBatch.findFirst.mockResolvedValueOnce({
      ...createBatchRow(),
      rows: [
        {
          errorMessage: null,
          id: 'row-1',
          normalizedData: { amount: '1000.00' },
          rawData: { Montant: '1000,00' },
          rowIndex: 1,
          status: 'READY',
        },
      ],
    });

    await expect(
      getPrismaPortfolioTaxImportBatchWithRowsForProfile({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      id: 'batch-1',
      rows: [{ id: 'row-1', status: 'READY' }],
    });
    expect(prisma.portfolioTaxImportBatch.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'batch-1', profileId: 'profile-1' },
      }),
    );
  });

  it('updates import row and batch statuses within profile scope', async () => {
    prisma.portfolioTaxImportRow.updateMany.mockResolvedValueOnce({
      count: 2,
    });
    prisma.portfolioTaxImportBatch.updateMany.mockResolvedValueOnce({
      count: 1,
    });

    await expect(
      updatePrismaPortfolioTaxImportRowsStatus({
        batchId: 'batch-1',
        profileId: 'profile-1',
        rowIds: ['row-1', 'row-2'],
        status: 'APPLIED',
      }),
    ).resolves.toBe(2);
    await expect(
      updatePrismaPortfolioTaxImportBatchStatus({
        batchId: 'batch-1',
        profileId: 'profile-1',
        status: 'APPLIED',
      }),
    ).resolves.toBe(true);
    expect(prisma.portfolioTaxImportRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          batch: { profileId: 'profile-1' },
          batchId: 'batch-1',
          id: { in: ['row-1', 'row-2'] },
        }),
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
