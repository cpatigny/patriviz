import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type * as PortfolioImportRepositoryModule from './portfolio-import-repository';

jest.mock('server-only', () => ({}));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(),
    portfolioImportBatch: {
      count: jest.fn(),
      deleteMany: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    portfolioImportRow: {
      deleteMany: jest.fn(),
      groupBy: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

const { prisma } = jest.requireMock('@/lib/prisma') as {
  prisma: {
    $transaction: jest.MockedFunction<TransactionMock>;
    portfolioImportBatch: {
      count: jest.MockedFunction<CountMock>;
      deleteMany: jest.MockedFunction<DeleteManyMock>;
      findFirst: jest.MockedFunction<FindFirstBatchMock>;
      findMany: jest.MockedFunction<FindManyMock>;
      updateMany: jest.MockedFunction<UpdateManyMock>;
    };
    portfolioImportRow: {
      deleteMany: jest.MockedFunction<DeleteManyMock>;
      groupBy: jest.MockedFunction<GroupByMock>;
      updateMany: jest.MockedFunction<UpdateManyMock>;
    };
  };
};
const {
  applyPrismaPortfolioImportBatchTransaction,
  cleanupExpiredPrismaPortfolioImportBatches,
  createPrismaPortfolioImportBatch,
  getPrismaPortfolioImportBatchWithRowsForProfile,
  listPrismaPortfolioImportBatchPageByAccountIdForProfile,
  updatePrismaPortfolioImportBatchStatus,
  updatePrismaPortfolioImportRowsStatus,
} = jest.requireActual<typeof PortfolioImportRepositoryModule>(
  './portfolio-import-repository',
);

type CountMock = (args: unknown) => Promise<number>;
type CreateBatchMock = (args: unknown) => Promise<unknown>;
type DeleteManyMock = (args: unknown) => Promise<{ count: number }>;
type FindFirstAccountMock = (args: unknown) => Promise<{ id: string } | null>;
type FindFirstBatchMock = (args: unknown) => Promise<unknown>;
type FindManyMock = (args: unknown) => Promise<unknown[]>;
type GroupByMock = (args: unknown) => Promise<unknown[]>;
type QueryRawMock = (args: unknown) => Promise<unknown[]>;
type TransactionMock = (
  callback: (client: unknown) => unknown,
) => Promise<unknown>;
type UpdateManyMock = (args: unknown) => Promise<{ count: number }>;

describe('portfolio import repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates an account-scoped import batch with staged rows', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstAccountMock>
        ).mockResolvedValueOnce({ id: 'account-1' }),
      },
      portfolioImportBatch: {
        create: (
          jest.fn() as jest.MockedFunction<CreateBatchMock>
        ).mockResolvedValueOnce(createBatchRow()),
      },
    };

    prisma.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioImportBatch({
        fileName: 'valorisations.csv',
        kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
        metadata: { parser: 'VALUATIONS_CSV_V1' },
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rows: [
          {
            normalizedData: { value: '1000.00' },
            rawData: { value: '1000,00' },
            rowHash: 'row-hash',
            rowIndex: 1,
            status: 'READY',
          },
        ],
      }),
    ).resolves.toMatchObject({
      fileName: 'valorisations.csv',
      kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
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
    expect(transaction.portfolioImportBatch.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          rowCount: 1,
          rows: {
            createMany: {
              data: [
                expect.objectContaining({
                  normalizedData: { value: '1000.00' },
                  rawData: { value: '1000,00' },
                  rowHash: 'row-hash',
                  rowIndex: 1,
                  status: 'READY',
                }),
              ],
            },
          },
        }),
      }),
    );
  });

  it('does not create a batch for an inaccessible account', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstAccountMock>
        ).mockResolvedValueOnce(null),
      },
      portfolioImportBatch: {
        create: jest.fn() as jest.MockedFunction<CreateBatchMock>,
      },
    };
    prisma.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioImportBatch({
        kind: PORTFOLIO_IMPORT_KINDS.positionsCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rows: [],
      }),
    ).resolves.toBeNull();
    expect(transaction.portfolioImportBatch.create).not.toHaveBeenCalled();
  });

  it('lists a paginated account import batch page with row status counts', async () => {
    prisma.portfolioImportBatch.count.mockResolvedValueOnce(7);
    prisma.portfolioImportBatch.findMany.mockResolvedValueOnce([
      {
        ...createBatchRow(),
        rows: [createRow()],
      },
    ]);
    prisma.portfolioImportRow.groupBy.mockResolvedValueOnce([
      {
        _count: { _all: 3 },
        batchId: 'batch-1',
        status: 'READY',
      },
      {
        _count: { _all: 1 },
        batchId: 'batch-1',
        status: 'NEEDS_RESOLUTION',
      },
    ]);

    await expect(
      listPrismaPortfolioImportBatchPageByAccountIdForProfile({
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
            IGNORED: 0,
            NEEDS_RESOLUTION: 1,
            READY: 3,
          },
          rows: [{ id: 'row-1' }],
          visibleRowCount: 1,
        },
      ],
      pageCount: 2,
      totalCount: 7,
    });
  });

  it('loads one profile import batch with rows', async () => {
    prisma.portfolioImportBatch.findFirst.mockResolvedValueOnce({
      ...createBatchRow(),
      rows: [createRow()],
    });

    await expect(
      getPrismaPortfolioImportBatchWithRowsForProfile({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      id: 'batch-1',
      rows: [{ id: 'row-1', status: 'READY' }],
    });
  });

  it('updates row and batch statuses within profile scope', async () => {
    prisma.portfolioImportRow.updateMany.mockResolvedValueOnce({ count: 2 });
    prisma.portfolioImportBatch.updateMany.mockResolvedValueOnce({ count: 1 });

    await expect(
      updatePrismaPortfolioImportRowsStatus({
        batchId: 'batch-1',
        profileId: 'profile-1',
        rowIds: ['row-1', 'row-2'],
        status: 'APPLIED',
      }),
    ).resolves.toBe(2);
    await expect(
      updatePrismaPortfolioImportBatchStatus({
        batchId: 'batch-1',
        profileId: 'profile-1',
        status: 'APPLIED',
      }),
    ).resolves.toBe(true);
    expect(prisma.portfolioImportRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          batch: { profileId: 'profile-1' },
          batchId: 'batch-1',
          id: { in: ['row-1', 'row-2'] },
        }),
      }),
    );
  });

  it('locks a batch and rows before applying import changes', async () => {
    const transaction = {
      $queryRaw: (jest.fn() as jest.MockedFunction<QueryRawMock>)
        .mockResolvedValueOnce([{ id: 'batch-1' }])
        .mockResolvedValueOnce([{ id: 'row-1' }]),
      portfolioImportBatch: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstBatchMock>
        ).mockResolvedValueOnce({
          ...createBatchRow(),
          rows: [createRow()],
        }),
        updateMany: (
          jest.fn() as jest.MockedFunction<UpdateManyMock>
        ).mockResolvedValueOnce({ count: 1 }),
      },
      portfolioImportRow: {
        updateMany: (
          jest.fn() as jest.MockedFunction<UpdateManyMock>
        ).mockResolvedValueOnce({ count: 1 }),
      },
    };
    prisma.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      applyPrismaPortfolioImportBatchTransaction(
        { batchId: 'batch-1', profileId: 'profile-1' },
        async (context) => {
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
    expect(transaction.portfolioImportRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          batch: { profileId: 'profile-1' },
          batchId: 'batch-1',
          id: { in: ['row-1'] },
        }),
      }),
    );
  });
  it('deletes expired import batches with cascading rows in bounded batches', async () => {
    const transaction = {
      portfolioImportBatch: {
        deleteMany: (
          jest.fn() as jest.MockedFunction<DeleteManyMock>
        ).mockResolvedValueOnce({ count: 2 }),
        findMany: (
          jest.fn() as jest.MockedFunction<FindManyMock>
        ).mockResolvedValueOnce([
          { id: 'batch-old-staged' },
          { id: 'batch-old-applied' },
        ]),
      },
      portfolioImportRow: {
        deleteMany: (
          jest.fn() as jest.MockedFunction<DeleteManyMock>
        ).mockResolvedValueOnce({ count: 7 }),
      },
    };
    prisma.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      cleanupExpiredPrismaPortfolioImportBatches({
        now: new Date('2026-05-20T12:00:00.000Z'),
        take: 100,
      }),
    ).resolves.toEqual({ deletedBatches: 2, deletedRows: 7 });
    expect(transaction.portfolioImportBatch.findMany).toHaveBeenCalledWith({
      orderBy: { updatedAt: 'asc' },
      select: { id: true },
      take: 100,
      where: {
        OR: [
          {
            status: 'STAGED',
            updatedAt: { lt: new Date('2026-05-19T12:00:00.000Z') },
          },
          {
            status: 'REJECTED',
            updatedAt: { lt: new Date('2026-05-13T12:00:00.000Z') },
          },
          {
            status: 'FAILED',
            updatedAt: { lt: new Date('2026-04-20T12:00:00.000Z') },
          },
          {
            status: 'APPLIED',
            updatedAt: { lt: new Date('2026-04-20T12:00:00.000Z') },
          },
        ],
      },
    });
    expect(transaction.portfolioImportRow.deleteMany).toHaveBeenCalledWith({
      where: { batchId: { in: ['batch-old-staged', 'batch-old-applied'] } },
    });
    expect(transaction.portfolioImportBatch.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['batch-old-staged', 'batch-old-applied'] } },
    });
  });
});

function createBatchRow() {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'valorisations.csv',
    id: 'batch-1',
    kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: 1,
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}

function createRow() {
  return {
    errorMessage: null,
    externalId: null,
    id: 'row-1',
    normalizedData: { value: '1000.00' },
    rawData: { value: '1000,00' },
    rowHash: 'row-hash',
    rowIndex: 1,
    status: 'READY',
  };
}
