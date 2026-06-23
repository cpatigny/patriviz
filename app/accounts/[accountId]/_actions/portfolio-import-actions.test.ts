/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';
import {
  PORTFOLIO_IMPORT_MAX_CSV_BYTES,
  PORTFOLIO_IMPORT_MAX_DATA_ROWS,
} from '@/lib/portfolio/imports/portfolio-import-limits';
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
const invalidatePortfolioCachesForAccountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const recomputePortfolioAnalyticsForTouchedAccountsMock =
  jest.fn<() => Promise<unknown>>();
const assertCanCreateValuationsMock = jest.fn<
  (
    profileId: string,
    requestedCount: number,
  ) => Promise<
    | { ok: true }
    | {
        message: string;
        ok: false;
      }
  >
>();
const assertCanCreatePortfolioPositionsMock = jest.fn<
  (
    profileId: string,
    requestedCount: number,
  ) => Promise<
    | { ok: true }
    | {
        message: string;
        ok: false;
      }
  >
>();
const assertCanCreatePortfolioTransactionsMock = jest.fn<
  (
    profileId: string,
    requestedCount: number,
  ) => Promise<
    | { ok: true }
    | {
        message: string;
        ok: false;
      }
  >
>();
const assertCanUsePortfolioImportsMock = jest.fn<
  (profileId: string) => Promise<
    | { ok: true }
    | {
        message: string;
        ok: false;
      }
  >
>();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/billing/billing-usage', () => ({
  assertCanCreatePortfolioPositions: assertCanCreatePortfolioPositionsMock,
  assertCanCreatePortfolioTransactions:
    assertCanCreatePortfolioTransactionsMock,
  assertCanCreateValuations: assertCanCreateValuationsMock,
  assertCanUsePortfolioImports: assertCanUsePortfolioImportsMock,
  withBillingQuotaLock: async (
    _profileId: string,
    operation: () => Promise<unknown>,
  ) => operation(),
}));

jest.mock('@/lib/cache/portfolio-cache-invalidation', () => ({
  invalidatePortfolioCachesForAccount: invalidatePortfolioCachesForAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-rebuild', () => ({
  PORTFOLIO_ANALYTICS_REBUILD_REASONS: {
    mutation: 'mutation',
    ownerAdmin: 'owner-admin',
  },
  recomputePortfolioAnalyticsForTouchedAccounts:
    recomputePortfolioAnalyticsForTouchedAccountsMock,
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
    invalidatePortfolioCachesForAccountMock.mockResolvedValue(0);
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockResolvedValue({
      ok: true,
    });
    assertCanCreatePortfolioPositionsMock.mockResolvedValue({ ok: true });
    assertCanCreatePortfolioTransactionsMock.mockResolvedValue({ ok: true });
    assertCanCreateValuationsMock.mockResolvedValue({ ok: true });
    assertCanUsePortfolioImportsMock.mockResolvedValue({ ok: true });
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

  it('rejects portfolio CSV staging when imports are not included in the plan', async () => {
    assertCanUsePortfolioImportsMock.mockResolvedValue({
      message:
        'L’import CSV est réservé aux abonnés Essentiel et Pro. Vous pouvez continuer en saisie manuelle ou passer à Essentiel.',
      ok: false,
    });
    const { stagePortfolioImportCsvAction } =
      await import('./portfolio-import-actions');

    await expect(
      stagePortfolioImportCsvAction(undefined, createStageFormData()),
    ).resolves.toMatchObject({
      message:
        'L’import CSV est réservé aux abonnés Essentiel et Pro. Vous pouvez continuer en saisie manuelle ou passer à Essentiel.',
      status: 'error',
    });
    expect(stagePortfolioValuationsCsvMock).not.toHaveBeenCalled();
  });

  it('applies a staged valuation import without refreshing account surfaces immediately', async () => {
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
    expect(assertCanCreateValuationsMock).toHaveBeenCalledWith('profile-1', 1);
    expect(invalidatePortfolioCachesForAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profile: { displayName: 'Owner', id: 'profile-1' },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects a staged valuation import when ready rows exceed the plan quota', async () => {
    assertCanCreateValuationsMock.mockResolvedValue({
      message:
        'Votre plan gratuit permet 10 valorisations. Passez à Essential pour en importer davantage.',
      ok: false,
    });
    getPrismaPortfolioImportBatchWithRowsForProfileMock.mockResolvedValue(
      createBatchWithRows(),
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
      batch: {
        id: 'batch-1',
        rowStatusCounts: {
          READY: 1,
        },
      },
      message:
        'Votre plan gratuit permet 10 valorisations. Passez à Essential pour en importer davantage.',
      status: 'error',
    });
    expect(assertCanCreateValuationsMock).toHaveBeenCalledWith('profile-1', 1);
    expect(applyPortfolioValuationsImportBatchMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_import.apply_rejected',
      fields: {
        accountId: 'account-1',
        batchId: 'batch-1',
        kind: PORTFOLIO_IMPORT_KINDS.valuationsCsv,
        reason: 'QUOTA_EXCEEDED',
      },
      level: 'info',
    });
  });

  it('rejects a staged position import when ready rows exceed the plan quota', async () => {
    assertCanCreatePortfolioPositionsMock.mockResolvedValue({
      message: 'Limite de supports atteinte.',
      ok: false,
    });
    getPrismaPortfolioImportBatchWithRowsForProfileMock.mockResolvedValue(
      createBatchWithRows({ kind: PORTFOLIO_IMPORT_KINDS.positionsCsv }),
    );
    const { applyPortfolioImportBatchAction } =
      await import('./portfolio-import-actions');

    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');
    formData.set('kind', PORTFOLIO_IMPORT_KINDS.positionsCsv);

    await expect(
      applyPortfolioImportBatchAction(undefined, formData),
    ).resolves.toMatchObject({
      message: 'Limite de supports atteinte.',
      status: 'error',
    });
    expect(assertCanCreatePortfolioPositionsMock).toHaveBeenCalledWith(
      'profile-1',
      1,
    );
    expect(applyPortfolioPositionsImportBatchMock).not.toHaveBeenCalled();
  });

  it('rejects a staged transaction import when ready rows exceed the plan quota', async () => {
    assertCanCreatePortfolioTransactionsMock.mockResolvedValue({
      message: 'Limite d’opérations atteinte.',
      ok: false,
    });
    getPrismaPortfolioImportBatchWithRowsForProfileMock.mockResolvedValue(
      createBatchWithRows({ kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv }),
    );
    const { applyPortfolioImportBatchAction } =
      await import('./portfolio-import-actions');

    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');
    formData.set('kind', PORTFOLIO_IMPORT_KINDS.transactionsCsv);

    await expect(
      applyPortfolioImportBatchAction(undefined, formData),
    ).resolves.toMatchObject({
      message: 'Limite d’opérations atteinte.',
      status: 'error',
    });
    expect(assertCanCreatePortfolioTransactionsMock).toHaveBeenCalledWith(
      'profile-1',
      1,
    );
    expect(applyPortfolioTransactionsImportBatchMock).not.toHaveBeenCalled();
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
    formData.set(
      'csvText',
      [
        'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
        'ETF World;ETF;CW8;FR0014003IY1;Amundi;C;ETF capitalisant;;;;;;;;',
      ].join('\n'),
    );

    await expect(
      stagePortfolioImportCsvAction(undefined, formData),
    ).resolves.toMatchObject({
      message: 'Les supports sont prêts à être vérifiés avant création.',
      status: 'success',
    });
    expect(stagePortfolioPositionsCsvMock).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    );
  });

  it('rejects a CSV sent to the wrong import kind with a clear message', async () => {
    const { stagePortfolioImportCsvAction } =
      await import('./portfolio-import-actions');
    const formData = createStageFormData();
    formData.set('kind', PORTFOLIO_IMPORT_KINDS.positionsCsv);

    await expect(
      stagePortfolioImportCsvAction(undefined, formData),
    ).resolves.toMatchObject({
      focusField: 'csvText',
      message:
        'Ce fichier ressemble à un CSV de valorisations. Sélectionnez le type d’import valorisations avant de prévisualiser.',
      status: 'error',
    });
    expect(stagePortfolioPositionsCsvMock).not.toHaveBeenCalled();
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
    formData.set(
      'csvText',
      [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-05-12;ACHAT;ETF World;FR0014003IY1;CW8;2;100,50;;1,00;EUR;Achat mensuel;buy-001',
      ].join('\n'),
    );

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

  it('rejects oversized portfolio CSV text before staging', async () => {
    const { stagePortfolioImportCsvAction } =
      await import('./portfolio-import-actions');
    const formData = createStageFormData();
    formData.set(
      'csvText',
      [
        'date;position_label;isin;symbol;value;currency',
        ...Array.from(
          { length: PORTFOLIO_IMPORT_MAX_DATA_ROWS + 1 },
          (_, index) =>
            `2026-05-${String((index % 28) + 1).padStart(2, '0')};ETF World;;;100,50;EUR`,
        ),
      ].join('\n'),
    );

    await expect(
      stagePortfolioImportCsvAction(undefined, formData),
    ).resolves.toMatchObject({
      focusField: 'csvText',
      message: 'Le CSV contient trop de lignes pour un import.',
      status: 'error',
    });
    expect(stagePortfolioValuationsCsvMock).not.toHaveBeenCalled();
  });

  it('rejects oversized portfolio CSV byte payloads before staging', async () => {
    const { stagePortfolioImportCsvAction } =
      await import('./portfolio-import-actions');
    const formData = createStageFormData();
    formData.set('csvText', 'x'.repeat(PORTFOLIO_IMPORT_MAX_CSV_BYTES + 1));

    await expect(
      stagePortfolioImportCsvAction(undefined, formData),
    ).resolves.toMatchObject({
      focusField: 'csvText',
      message: 'Le CSV est trop volumineux pour être importé.',
      status: 'error',
    });
    expect(stagePortfolioValuationsCsvMock).not.toHaveBeenCalled();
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
