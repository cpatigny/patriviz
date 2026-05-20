/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioImportBatchSummary,
  PortfolioImportBatchWithRows,
} from '@/lib/portfolio/imports/portfolio-import-repository';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
}>;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const stagePortfolioValuationsCsvMock = jest.fn() as jest.MockedFunction<
  (input: unknown) => Promise<PortfolioImportBatchSummary | null>
>;
const stagePortfolioPositionsCsvMock = jest.fn() as jest.MockedFunction<
  (input: unknown) => Promise<PortfolioImportBatchSummary | null>
>;
const stagePortfolioTransactionsCsvMock = jest.fn() as jest.MockedFunction<
  (input: unknown) => Promise<PortfolioImportBatchSummary | null>
>;
const applyPortfolioValuationsImportBatchMock =
  jest.fn() as jest.MockedFunction<
    (input: unknown) => Promise<{
      appliedRows: number;
      batchId: string;
      failedRows: number;
      ok: true;
    }>
  >;
const applyPortfolioPositionsImportBatchMock = jest.fn() as jest.MockedFunction<
  (input: unknown) => Promise<{
    appliedRows: number;
    batchId: string;
    failedRows: number;
    ok: true;
  }>
>;
const applyPortfolioTransactionsImportBatchMock =
  jest.fn() as jest.MockedFunction<
    (input: unknown) => Promise<{
      appliedRows: number;
      batchId: string;
      failedRows: number;
      ok: true;
    }>
  >;
const getPrismaPortfolioImportBatchWithRowsForProfileMock =
  jest.fn() as jest.MockedFunction<
    (input: unknown) => Promise<PortfolioImportBatchWithRows | null>
  >;
const updatePrismaPortfolioImportBatchStatusMock =
  jest.fn() as jest.MockedFunction<(input: unknown) => Promise<boolean>>;
const updatePrismaPortfolioImportRowsStatusMock =
  jest.fn() as jest.MockedFunction<(input: unknown) => Promise<number>>;
const captureServerErrorMock = jest.fn();
const revalidatePathMock = jest.fn();
const writeServerLogMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/imports/portfolio-valuation-imports', () => ({
  applyPortfolioValuationsImportBatch: applyPortfolioValuationsImportBatchMock,
  stagePortfolioValuationsCsv: stagePortfolioValuationsCsvMock,
}));

jest.mock('@/lib/portfolio/imports/portfolio-position-imports', () => ({
  applyPortfolioPositionsImportBatch: applyPortfolioPositionsImportBatchMock,
  stagePortfolioPositionsCsv: stagePortfolioPositionsCsvMock,
}));

jest.mock('@/lib/portfolio/imports/portfolio-transaction-imports', () => ({
  applyPortfolioTransactionsImportBatch:
    applyPortfolioTransactionsImportBatchMock,
  stagePortfolioTransactionsCsv: stagePortfolioTransactionsCsvMock,
}));

jest.mock('@/lib/portfolio/imports/portfolio-import-repository', () => ({
  getPrismaPortfolioImportBatchWithRowsForProfile:
    getPrismaPortfolioImportBatchWithRowsForProfileMock,
  updatePrismaPortfolioImportBatchStatus:
    updatePrismaPortfolioImportBatchStatusMock,
  updatePrismaPortfolioImportRowsStatus:
    updatePrismaPortfolioImportRowsStatusMock,
}));

jest.mock('@/lib/observability/server-error-tracking', () => ({
  captureServerError: captureServerErrorMock,
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

describe('portfolio import actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
  });

  it('stages a valuation CSV and returns a row-status preview', async () => {
    stagePortfolioValuationsCsvMock.mockResolvedValue(createBatchSummary());
    getPrismaPortfolioImportBatchWithRowsForProfileMock.mockResolvedValue(
      createBatchWithRows(),
    );
    const { stagePortfolioImportCsvAction } =
      await import('./portfolio-import-actions');

    await expect(
      stagePortfolioImportCsvAction(undefined, createStageFormData()),
    ).resolves.toMatchObject({
      batch: {
        id: 'batch-1',
        rowStatusCounts: {
          APPLIED: 0,
          ERROR: 1,
          IGNORED: 0,
          NEEDS_RESOLUTION: 0,
          READY: 1,
        },
        rows: [
          expect.objectContaining({
            rawData: {
              currency: 'EUR',
              date: '2026-05-12',
              position_label: 'ETF World',
              value: '100,50',
            },
            status: 'READY',
          }),
          expect.objectContaining({
            errorMessage: 'Valeur invalide',
            status: 'ERROR',
          }),
        ],
      },
      status: 'success',
    });
    expect(stagePortfolioValuationsCsvMock).toHaveBeenCalledWith({
      fileName: 'valorisations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: expect.stringContaining('date;position_label'),
    });
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_import.staged',
      fields: {
        accountId: 'account-1',
        batchId: 'batch-1',
        errorRows: 1,
        ignoredRows: 0,
        kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
        needsResolutionRows: 0,
        readyRows: 1,
        rowCount: 2,
        statusAppliedRows: 0,
      },
      level: 'info',
    });
  });

  it('applies a staged valuation import and revalidates account surfaces', async () => {
    applyPortfolioValuationsImportBatchMock.mockResolvedValue({
      appliedRows: 2,
      batchId: 'batch-1',
      failedRows: 0,
      ok: true,
    });
    getPrismaPortfolioImportBatchWithRowsForProfileMock.mockResolvedValue(
      createBatchWithRows({ status: 'APPLIED' }),
    );
    const { applyPortfolioImportBatchAction } =
      await import('./portfolio-import-actions');

    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');
    formData.set('kind', PORTFOLIO_IMPORT_KINDS.valuationsCsv);

    await expect(
      applyPortfolioImportBatchAction(undefined, formData),
    ).resolves.toMatchObject({
      message: '2 ligne(s) appliquée(s).',
      status: 'success',
    });
    expect(applyPortfolioValuationsImportBatchMock).toHaveBeenCalledWith({
      batchId: 'batch-1',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-1');
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts');
  });

  it('stages a position CSV through the position import service', async () => {
    stagePortfolioPositionsCsvMock.mockResolvedValue({
      ...createBatchSummary(),
      kind: PORTFOLIO_IMPORT_KINDS.positionsCsv,
    });
    getPrismaPortfolioImportBatchWithRowsForProfileMock.mockResolvedValue(
      createBatchWithRows({ kind: PORTFOLIO_IMPORT_KINDS.positionsCsv }),
    );
    const { stagePortfolioImportCsvAction } =
      await import('./portfolio-import-actions');
    const formData = createStageFormData();
    formData.set('kind', PORTFOLIO_IMPORT_KINDS.positionsCsv);

    await expect(
      stagePortfolioImportCsvAction(undefined, formData),
    ).resolves.toMatchObject({
      message: 'Les positions sont prêtes à être vérifiées avant création.',
      status: 'success',
    });
    expect(stagePortfolioPositionsCsvMock).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    );
  });

  it('stages a transaction CSV through the transaction import service', async () => {
    stagePortfolioTransactionsCsvMock.mockResolvedValue({
      ...createBatchSummary(),
      kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv,
    });
    getPrismaPortfolioImportBatchWithRowsForProfileMock.mockResolvedValue(
      createBatchWithRows({ kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv }),
    );
    const { stagePortfolioImportCsvAction } =
      await import('./portfolio-import-actions');
    const formData = createStageFormData();
    formData.set('kind', PORTFOLIO_IMPORT_KINDS.transactionsCsv);

    await expect(
      stagePortfolioImportCsvAction(undefined, formData),
    ).resolves.toMatchObject({
      message: 'Les opérations sont prêtes à être vérifiées avant application.',
      status: 'success',
    });
    expect(stagePortfolioTransactionsCsvMock).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    );
  });
});

function createStageFormData() {
  const formData = new FormData();
  formData.set('accountId', 'account-1');
  formData.set('kind', PORTFOLIO_IMPORT_KINDS.valuationsCsv);
  formData.set('fileName', 'valorisations.csv');
  formData.set(
    'csvText',
    [
      'date;position_label;isin;symbol;value;currency',
      '2026-05-12;ETF World;;;100,50;EUR',
    ].join('\n'),
  );

  return formData;
}

function createBatchSummary(): PortfolioImportBatchSummary {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'valorisations.csv',
    id: 'batch-1',
    kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: 2,
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}

function createBatchWithRows(
  overrides: Partial<ReturnType<typeof createBatchSummary>> = {},
): PortfolioImportBatchWithRows {
  return {
    ...createBatchSummary(),
    ...overrides,
    rows: [
      {
        errorMessage: null,
        externalId: null,
        id: 'row-ready',
        normalizedData: null,
        rawData: {
          currency: 'EUR',
          date: '2026-05-12',
          position_label: 'ETF World',
          value: '100,50',
        },
        rowHash: 'hash-ready',
        rowIndex: 1,
        status: 'READY',
      },
      {
        errorMessage: 'Valeur invalide',
        externalId: null,
        id: 'row-error',
        normalizedData: null,
        rawData: { value: '-10' },
        rowHash: null,
        rowIndex: 2,
        status: 'ERROR',
      },
    ],
  };
}
