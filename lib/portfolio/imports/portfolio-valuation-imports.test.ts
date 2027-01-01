import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type { Prisma } from '@/lib/generated/prisma/client';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';
import type { PersistPortfolioValuationSnapshotInput } from '../portfolio-valuations';
import type {
  ApplyPortfolioImportBatchTransactionContext,
  CreatePortfolioImportBatchInput,
  PortfolioImportBatchSummary,
  PortfolioImportBatchWithRows,
} from './portfolio-import-repository';

type MockPortfolioImportTransaction = {
  portfolioPosition: {
    findMany: (input: unknown) => Promise<{ id: string }[]>;
  };
};

const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn<
    (
      profileId: string,
      accountId: string,
    ) => Promise<PortfolioAccountSummary | null>
  >();
const listPrismaPortfolioPositionsByAccountIdForProfileMock =
  jest.fn<
    (
      profileId: string,
      accountId: string,
    ) => Promise<PortfolioPositionSummary[]>
  >();
const upsertPrismaPortfolioValuationSnapshotsInTransactionMock =
  jest.fn<
    (
      transaction: unknown,
      inputs: readonly PersistPortfolioValuationSnapshotInput[],
    ) => Promise<unknown[]>
  >();
const applyPrismaPortfolioImportBatchTransactionMock =
  jest.fn<
    (
      input: { batchId: string; profileId: string },
      callback: (
        context: ApplyPortfolioImportBatchTransactionContext,
        transaction: MockPortfolioImportTransaction,
      ) => Promise<unknown>,
    ) => Promise<unknown>
  >();
const createPrismaPortfolioImportBatchMock =
  jest.fn<
    (
      input: CreatePortfolioImportBatchInput,
    ) => Promise<PortfolioImportBatchSummary | null>
  >();

jest.mock('server-only', () => ({}));
jest.mock('../portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfile:
    findPrismaPortfolioAccountByIdForProfileMock,
}));
jest.mock('../portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByAccountIdForProfile:
    listPrismaPortfolioPositionsByAccountIdForProfileMock,
}));
jest.mock('../portfolio-valuation-repository', () => ({
  upsertPrismaPortfolioValuationSnapshotsInTransaction:
    upsertPrismaPortfolioValuationSnapshotsInTransactionMock,
}));
jest.mock('./portfolio-import-repository', () => ({
  applyPrismaPortfolioImportBatchTransaction:
    applyPrismaPortfolioImportBatchTransactionMock,
  createPrismaPortfolioImportBatch: createPrismaPortfolioImportBatchMock,
}));

describe('portfolio valuation imports', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(
      createAccount(),
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      createPosition(),
    ]);
    createPrismaPortfolioImportBatchMock.mockImplementation(async (input) => ({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: input.fileName ?? null,
      id: 'batch-1',
      kind: input.kind,
      portfolioAccountId: input.portfolioAccountId,
      profileId: input.profileId,
      rowCount: input.rows.length,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    }));
  });

  it('stages valuation rows resolved by ISIN, symbol, then label', async () => {
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      createPosition({
        id: 'position-isin',
        isin: 'FR0000123456',
        label: 'Par ISIN',
        symbol: null,
      }),
      createPosition({
        id: 'position-symbol',
        isin: null,
        label: 'Par symbole',
        symbol: 'CW8',
      }),
      createPosition({
        id: 'position-label',
        isin: null,
        label: 'Fonds Europe',
        symbol: null,
      }),
    ]);
    const { stagePortfolioValuationsCsv } =
      await import('./portfolio-valuation-imports');

    await expect(
      stagePortfolioValuationsCsv({
        fileName: 'valorisations.csv',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: [
          'date;position_label;isin;symbol;value;currency',
          '2026-05-12;;FR0000123456;;100,50;EUR',
          '12/05/2026;;;CW8;200.00;EUR',
          '2026-05-12;Fonds Europe;;;300;EUR',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({
      kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
      rowCount: 3,
    });
    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              positionId: 'position-isin',
              value: '100.50',
              valuedAt: '2026-05-12',
            }),
            status: 'READY',
          }),
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              positionId: 'position-symbol',
            }),
            status: 'READY',
          }),
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              positionId: 'position-label',
            }),
            status: 'READY',
          }),
        ],
      }),
    );
  });

  it('stages unresolved positions separately from invalid rows', async () => {
    const { stagePortfolioValuationsCsv } =
      await import('./portfolio-valuation-imports');

    await stagePortfolioValuationsCsv({
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;position_label;isin;symbol;value;currency',
        '2026-05-12;Inconnue;;;100,50;EUR',
        '2026-05-12;ETF World;;;-100,50;EUR',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            status: 'NEEDS_RESOLUTION',
          }),
          expect.objectContaining({
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('rejects valuation rows dated in the future during staging', async () => {
    const { stagePortfolioValuationsCsv } =
      await import('./portfolio-valuation-imports');

    await stagePortfolioValuationsCsv({
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;position_label;isin;symbol;value;currency',
        '9999-12-31;ETF World;;;100,50;EUR',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Ligne invalide : la date de valorisation ne peut pas être dans le futur.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('rejects staging when the account is inaccessible', async () => {
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValueOnce(null);
    const { stagePortfolioValuationsCsv } =
      await import('./portfolio-valuation-imports');

    await expect(
      stagePortfolioValuationsCsv({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: 'date;position_label;isin;symbol;value;currency',
      }),
    ).resolves.toBeNull();
    expect(createPrismaPortfolioImportBatchMock).not.toHaveBeenCalled();
  });

  it('applies ready valuation rows and marks blocked rows as failed', async () => {
    const batch = createBatchWithRows([
      {
        id: 'row-ready',
        normalizedData: {
          currency: 'EUR',
          positionId: 'position-1',
          positionLabel: 'ETF World',
          value: '100.50',
          valuedAt: '2026-05-12',
        },
        status: 'READY',
      },
      {
        id: 'row-resolution',
        normalizedData: null,
        status: 'NEEDS_RESOLUTION',
      },
    ]);
    const updateRowsStatus = jest.fn<
      ApplyPortfolioImportBatchTransactionContext['updateRowsStatus']
    >(async () => 1);
    const updateBatchStatus = jest.fn<
      ApplyPortfolioImportBatchTransactionContext['updateBatchStatus']
    >(async () => true);
    const transaction: MockPortfolioImportTransaction = {
      portfolioPosition: {
        findMany: jest.fn(async () => [{ id: 'position-1' }]),
      },
    };
    applyPrismaPortfolioImportBatchTransactionMock.mockImplementationOnce(
      async (_input, callback) =>
        callback(
          {
            batch,
            openedAt: new Date('2020-01-01'),
            currency: 'EUR',
            updateBatchStatus,
            updateRowsStatus,
          },
          transaction,
        ),
    );
    upsertPrismaPortfolioValuationSnapshotsInTransactionMock.mockResolvedValue(
      [],
    );
    const { applyPortfolioValuationsImportBatch } =
      await import('./portfolio-valuation-imports');

    await expect(
      applyPortfolioValuationsImportBatch({
        batchId: 'batch-1',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 1,
      batchId: 'batch-1',
      failedRows: 1,
      ok: true,
    });
    expect(
      upsertPrismaPortfolioValuationSnapshotsInTransactionMock,
    ).toHaveBeenCalledWith(transaction, [
      expect.objectContaining({
        portfolioPositionId: 'position-1',
        value: '100.50',
        valuedAt: new Date('2026-05-12T00:00:00.000Z'),
      }),
    ]);
    expect(updateRowsStatus).toHaveBeenCalledWith({
      rowIds: ['row-ready'],
      status: 'APPLIED',
    });
    expect(updateBatchStatus).toHaveBeenCalledWith('FAILED');
  });

  it('rejects normalized valuation rows dated in the future during application', async () => {
    const batch = createBatchWithRows([
      {
        id: 'row-future',
        normalizedData: {
          currency: 'EUR',
          positionId: 'position-1',
          positionLabel: 'ETF World',
          value: '100.50',
          valuedAt: '9999-12-31',
        },
        status: 'READY',
      },
    ]);
    const updateRowsStatus = jest.fn<
      ApplyPortfolioImportBatchTransactionContext['updateRowsStatus']
    >(async () => 1);
    const updateBatchStatus = jest.fn<
      ApplyPortfolioImportBatchTransactionContext['updateBatchStatus']
    >(async () => true);
    const transaction: MockPortfolioImportTransaction = {
      portfolioPosition: {
        findMany: jest.fn(async () => [{ id: 'position-1' }]),
      },
    };
    applyPrismaPortfolioImportBatchTransactionMock.mockImplementationOnce(
      async (_input, callback) =>
        callback(
          {
            batch,
            openedAt: new Date('2020-01-01'),
            currency: 'EUR',
            updateBatchStatus,
            updateRowsStatus,
          },
          transaction,
        ),
    );
    const { applyPortfolioValuationsImportBatch } =
      await import('./portfolio-valuation-imports');

    await expect(
      applyPortfolioValuationsImportBatch({
        batchId: 'batch-1',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 0,
      batchId: 'batch-1',
      failedRows: 1,
      ok: true,
    });
    expect(updateRowsStatus).toHaveBeenCalledWith({
      errorMessage: 'Donnée de valorisation normalisée invalide.',
      rowIds: ['row-future'],
      status: 'ERROR',
    });
    expect(
      upsertPrismaPortfolioValuationSnapshotsInTransactionMock,
    ).not.toHaveBeenCalled();
  });
});

function createAccount(): PortfolioAccountSummary {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind: 'PEA',
    name: 'PEA',
    openedAt: new Date('2026-01-01T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createPosition(
  overrides: Partial<{
    id: string;
    isin: string | null;
    label: string;
    symbol: string | null;
  }> = {},
): PortfolioPositionSummary {
  return {
    assetType: 'ETF',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'ETF World',
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createBatchWithRows(
  rows: Array<{
    id: string;
    normalizedData: unknown;
    status: PortfolioImportBatchWithRows['rows'][number]['status'];
  }>,
): PortfolioImportBatchWithRows {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'valorisations.csv',
    id: 'batch-1',
    kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: rows.length,
    rows: rows.map((row, index) => ({
      errorMessage: null,
      externalId: null,
      id: row.id,
      normalizedData: row.normalizedData as Prisma.JsonValue,
      rawData: {},
      rowHash: null,
      rowIndex: index + 1,
      status: row.status,
    })),
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}
