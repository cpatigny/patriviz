import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TAX_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type * as PortfolioTaxImportRepositoryModule from './portfolio-tax-import-repository';

jest.mock('server-only', () => ({}));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    portfolioTaxImportBatch: {
      count: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    portfolioTaxImportRow: {
      groupBy: jest.fn(),
      updateMany: jest.fn(),
    },
    portfolioTaxLot: {
      findUnique: jest.fn(),
    },
  },
}));

const { prisma } = jest.requireMock('@/lib/prisma') as {
  prisma: {
    $transaction: jest.MockedFunction<TransactionMock>;
    $queryRaw: jest.MockedFunction<QueryRawMock>;
    portfolioTaxImportBatch: {
      count: jest.MockedFunction<CountMock>;
      findFirst: jest.MockedFunction<FindFirstBatchMock>;
      findMany: jest.MockedFunction<FindManyMock>;
      updateMany: jest.MockedFunction<UpdateManyMock>;
    };
    portfolioTaxImportRow: {
      groupBy: jest.MockedFunction<GroupByMock>;
      updateMany: jest.MockedFunction<UpdateManyMock>;
    };
    portfolioTaxLot: {
      findUnique: jest.MockedFunction<FindUniqueMock>;
    };
  };
};
const {
  applyPrismaPortfolioTaxImportBatchTransaction,
  createPrismaPortfolioTaxImportBatch,
  getPrismaPortfolioTaxImportBatchWithRowsForProfile,
  listPrismaPortfolioTaxImportBatchPageByAccountIdForProfile,
  listPrismaPortfolioTaxImportBatchesByAccountIdForProfile,
  listPrismaPortfolioTaxImportBatchesByProfileId,
  updatePrismaPortfolioTaxImportBatchStatus,
  updatePrismaPortfolioTaxImportRowsStatus,
} = jest.requireActual<typeof PortfolioTaxImportRepositoryModule>(
  './portfolio-tax-import-repository',
);

type CreateBatchMock = (args: unknown) => Promise<unknown>;
type CountMock = (args: unknown) => Promise<number>;
type FindFirstBatchMock = (args: unknown) => Promise<unknown>;
type FindFirstMock = (args: unknown) => Promise<{ id: string } | null>;
type FindManyMock = (args: unknown) => Promise<unknown[]>;
type FindUniqueMock = (args: unknown) => Promise<{ id: string } | null>;
type GroupByMock = (args: unknown) => Promise<unknown[]>;
type QueryRawMock = (args: unknown) => Promise<unknown[]>;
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

  it('lists a paginated active account import batch page with limited row previews', async () => {
    prisma.portfolioTaxImportBatch.count.mockResolvedValueOnce(7);
    prisma.portfolioTaxImportBatch.findMany.mockResolvedValueOnce([
      {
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
      },
    ]);
    prisma.portfolioTaxImportRow.groupBy.mockResolvedValueOnce([
      {
        _count: { _all: 3 },
        batchId: 'batch-1',
        status: 'READY',
      },
      {
        _count: { _all: 1 },
        batchId: 'batch-1',
        status: 'IGNORED',
      },
    ]);

    await expect(
      listPrismaPortfolioTaxImportBatchPageByAccountIdForProfile({
        accountId: 'account-1',
        currentPage: 2,
        pageSize: 5,
        profileId: 'profile-1',
        rowPreviewSize: 1,
      }),
    ).resolves.toMatchObject({
      currentPage: 2,
      items: [
        {
          id: 'batch-1',
          rowStatusCounts: {
            APPLIED: 0,
            ERROR: 0,
            IGNORED: 1,
            PENDING: 0,
            READY: 3,
          },
          rows: [{ id: 'row-1' }],
          visibleRowCount: 1,
        },
      ],
      pageCount: 2,
      totalCount: 7,
    });
    expect(prisma.portfolioTaxImportBatch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          rows: expect.objectContaining({
            take: 1,
          }),
        }),
        skip: 5,
        take: 5,
      }),
    );
    expect(prisma.portfolioTaxImportRow.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['batchId', 'status'],
        where: expect.objectContaining({
          batch: { profileId: 'profile-1' },
          batchId: { in: ['batch-1'] },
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

  it('locks a batch and rows before applying import changes in one transaction', async () => {
    const transaction = {
      $queryRaw: (jest.fn() as jest.MockedFunction<QueryRawMock>)
        .mockResolvedValueOnce([
          { id: 'batch-1', portfolioAccountId: 'account-1' },
        ])
        .mockResolvedValueOnce([{ id: 'row-1' }]),
      portfolioPosition: {
        findFirst: jest.fn(),
      },
      portfolioTaxImportBatch: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstBatchMock>
        ).mockResolvedValueOnce({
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
        }),
        updateMany: (
          jest.fn() as jest.MockedFunction<UpdateManyMock>
        ).mockResolvedValueOnce({ count: 1 }),
      },
      portfolioTaxImportRow: {
        updateMany: (
          jest.fn() as jest.MockedFunction<UpdateManyMock>
        ).mockResolvedValueOnce({ count: 1 }),
      },
      portfolioTaxLot: {
        findUnique: (
          jest.fn() as jest.MockedFunction<FindUniqueMock>
        ).mockResolvedValueOnce({ id: 'tax-lot-1' }),
      },
    };
    prisma.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      applyPrismaPortfolioTaxImportBatchTransaction(
        { batchId: 'batch-1', profileId: 'profile-1' },
        async (context) => {
          await context.findTaxLotBySourceImportRowId('row-1');
          await context.updateRowsStatus({
            rowIds: ['row-1'],
            status: 'APPLIED',
          });
          await context.updateBatchStatus('APPLIED');

          return { ok: true };
        },
      ),
    ).resolves.toEqual({ ok: true });
    expect(transaction.$queryRaw).toHaveBeenCalledTimes(2);
    expect(transaction.portfolioTaxLot.findUnique).toHaveBeenCalledWith({
      select: { id: true },
      where: { sourceImportRowId: 'row-1' },
    });
    expect(transaction.portfolioTaxImportRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          batch: { profileId: 'profile-1' },
          batchId: 'batch-1',
          id: { in: ['row-1'] },
        }),
      }),
    );
    expect(transaction.portfolioTaxImportBatch.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'APPLIED' },
        where: { id: 'batch-1', profileId: 'profile-1' },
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
