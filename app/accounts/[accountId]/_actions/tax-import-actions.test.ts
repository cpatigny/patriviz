/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type {
  ApplyPortfolioTaxImportBatchResult,
  RejectPortfolioTaxImportBatchResult,
  RejectPortfolioTaxImportRowResult,
  StageBrokerageTaxImportCsvInput,
  StageCryptoTaxImportCsvInput,
  StageEmployeeSavingsTaxImportCsvInput,
  StageLifeInsuranceTaxImportCsvInput,
} from '@/lib/portfolio/tax/imports/portfolio-tax-imports';
import {
  PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE,
  PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-limits';
import type { PortfolioTaxImportBatchSummary } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { createTaxImportCsvWithDataRows } from '@/tests/support/csv';

import type { PortfolioTaxImportFormState } from './tax-import-actions';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
}>;

type StageCryptoTaxImportCsvMock = (
  input: StageCryptoTaxImportCsvInput,
) => Promise<PortfolioTaxImportBatchSummary | null>;
type StageBrokerageTaxImportCsvMock = (
  input: StageBrokerageTaxImportCsvInput,
) => Promise<PortfolioTaxImportBatchSummary | null>;
type StageLifeInsuranceTaxImportCsvMock = (
  input: StageLifeInsuranceTaxImportCsvInput,
) => Promise<PortfolioTaxImportBatchSummary | null>;
type StageEmployeeSavingsTaxImportCsvMock = (
  input: StageEmployeeSavingsTaxImportCsvInput,
) => Promise<PortfolioTaxImportBatchSummary | null>;

type ApplyPortfolioTaxImportBatchMock = (input: {
  batchId: string;
  profileId: string;
}) => Promise<ApplyPortfolioTaxImportBatchResult>;
type RejectPortfolioTaxImportBatchMock = (input: {
  batchId: string;
  profileId: string;
}) => Promise<RejectPortfolioTaxImportBatchResult>;
type RejectPortfolioTaxImportRowMock = (input: {
  batchId: string;
  profileId: string;
  rowId: string;
}) => Promise<RejectPortfolioTaxImportRowResult>;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const stageCryptoTaxImportCsvMock =
  jest.fn() as jest.MockedFunction<StageCryptoTaxImportCsvMock>;
const stageBrokerageTaxImportCsvMock =
  jest.fn() as jest.MockedFunction<StageBrokerageTaxImportCsvMock>;
const stageLifeInsuranceTaxImportCsvMock =
  jest.fn() as jest.MockedFunction<StageLifeInsuranceTaxImportCsvMock>;
const stageEmployeeSavingsTaxImportCsvMock =
  jest.fn() as jest.MockedFunction<StageEmployeeSavingsTaxImportCsvMock>;
const applyPortfolioTaxImportBatchMock =
  jest.fn() as jest.MockedFunction<ApplyPortfolioTaxImportBatchMock>;
const rejectPortfolioTaxImportBatchMock =
  jest.fn() as jest.MockedFunction<RejectPortfolioTaxImportBatchMock>;
const rejectPortfolioTaxImportRowMock =
  jest.fn() as jest.MockedFunction<RejectPortfolioTaxImportRowMock>;
const revalidatePathMock = jest.fn();
const invalidatePortfolioCachesForAccountMock =
  jest.fn<() => Promise<number>>();
const recomputePortfolioAnalyticsForTouchedAccountsMock =
  jest.fn<() => Promise<unknown>>();
const assertCanUseTaxImportsMock =
  jest.fn<
    (
      profileId: string,
    ) => Promise<{ ok: true } | { message: string; ok: false }>
  >();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/billing/billing-usage', () => ({
  assertCanUseTaxImports: assertCanUseTaxImportsMock,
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

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

jest.mock('@/lib/portfolio/tax/imports/portfolio-tax-imports', () => ({
  applyPortfolioTaxImportBatch: applyPortfolioTaxImportBatchMock,
  rejectPortfolioTaxImportBatch: rejectPortfolioTaxImportBatchMock,
  rejectPortfolioTaxImportRow: rejectPortfolioTaxImportRowMock,
  stageBrokerageTaxImportCsv: stageBrokerageTaxImportCsvMock,
  stageCryptoTaxImportCsv: stageCryptoTaxImportCsvMock,
  stageEmployeeSavingsTaxImportCsv: stageEmployeeSavingsTaxImportCsvMock,
  stageLifeInsuranceTaxImportCsv: stageLifeInsuranceTaxImportCsvMock,
}));

describe('portfolio tax import actions', () => {
  const initialState: PortfolioTaxImportFormState = {
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    stageBrokerageTaxImportCsvMock.mockReset();
    stageCryptoTaxImportCsvMock.mockReset();
    stageEmployeeSavingsTaxImportCsvMock.mockReset();
    stageLifeInsuranceTaxImportCsvMock.mockReset();
    applyPortfolioTaxImportBatchMock.mockReset();
    rejectPortfolioTaxImportBatchMock.mockReset();
    rejectPortfolioTaxImportRowMock.mockReset();
    revalidatePathMock.mockReset();
    invalidatePortfolioCachesForAccountMock.mockResolvedValue(0);
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockReset();
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockResolvedValue({
      ok: true,
    });
    assertCanUseTaxImportsMock.mockReset();
    assertCanUseTaxImportsMock.mockResolvedValue({ ok: true });
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
  });

  it('stages a CTO CSV import without forcing a route refresh', async () => {
    stageBrokerageTaxImportCsvMock.mockResolvedValue({
      ...createImportBatch(),
      fileName: 'cto.csv',
      id: 'batch-cto',
      kind: 'BROKERAGE_CSV',
      portfolioAccountId: 'account-cto',
      rowCount: 1,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-cto');
    formData.set('csvText', 'date,type,montant\n2026-01-01,Achat,1000');
    formData.set('fileName', 'cto.csv');

    const { stageBrokerageTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageBrokerageTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: '1 ligne importée pour revue.',
      status: 'success',
    });
    expect(stageBrokerageTaxImportCsvMock).toHaveBeenCalledWith({
      fileName: 'cto.csv',
      portfolioAccountId: 'account-cto',
      profileId: 'profile-1',
      text: 'date,type,montant\n2026-01-01,Achat,1000',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('blocks fiscal CSV staging when tax imports are not included in the plan', async () => {
    assertCanUseTaxImportsMock.mockResolvedValue({
      message: 'L’import CSV fiscal est réservé aux abonnés Essentiel et Pro.',
      ok: false,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-cto');
    formData.set('csvText', 'date,type,montant\n2026-01-01,Achat,1000');
    formData.set('fileName', 'cto.csv');

    const { stageBrokerageTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageBrokerageTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: 'L’import CSV fiscal est réservé aux abonnés Essentiel et Pro.',
      status: 'error',
    });

    expect(assertCanUseTaxImportsMock).toHaveBeenCalledWith('profile-1');
    expect(stageBrokerageTaxImportCsvMock).not.toHaveBeenCalled();
  });

  it('stages an assurance-vie CSV import without forcing a route refresh', async () => {
    stageLifeInsuranceTaxImportCsvMock.mockResolvedValue({
      ...createImportBatch(),
      fileName: 'assurance-vie.csv',
      id: 'batch-av',
      kind: 'LIFE_INSURANCE_CSV',
      portfolioAccountId: 'account-av',
      rowCount: 1,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-av');
    formData.set(
      'csvText',
      'date,type,montant\n2026-01-01,Produit taxable,800',
    );
    formData.set('fileName', 'assurance-vie.csv');

    const { stageLifeInsuranceTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageLifeInsuranceTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: '1 ligne importée pour revue.',
      status: 'success',
    });
    expect(stageLifeInsuranceTaxImportCsvMock).toHaveBeenCalledWith({
      fileName: 'assurance-vie.csv',
      portfolioAccountId: 'account-av',
      profileId: 'profile-1',
      text: 'date,type,montant\n2026-01-01,Produit taxable,800',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('stages an employee savings CSV import without forcing a route refresh', async () => {
    stageEmployeeSavingsTaxImportCsvMock.mockResolvedValue({
      ...createImportBatch(),
      fileName: 'pee.csv',
      id: 'batch-pee',
      kind: 'EMPLOYEE_SAVINGS_CSV',
      portfolioAccountId: 'account-pee',
      rowCount: 1,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-pee');
    formData.set(
      'csvText',
      'date,type,montant,date de disponibilité\n2026-01-01,Participation,1000,2031-01-01',
    );
    formData.set('fileName', 'pee.csv');

    const { stageEmployeeSavingsTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageEmployeeSavingsTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: '1 ligne importée pour revue.',
      status: 'success',
    });
    expect(stageEmployeeSavingsTaxImportCsvMock).toHaveBeenCalledWith({
      fileName: 'pee.csv',
      portfolioAccountId: 'account-pee',
      profileId: 'profile-1',
      text: 'date,type,montant,date de disponibilité\n2026-01-01,Participation,1000,2031-01-01',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('stages a crypto CSV import without forcing a route refresh', async () => {
    stageCryptoTaxImportCsvMock.mockResolvedValue(createImportBatch());
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('csvText', 'date,type,amount\n2026-01-01,BUY,1000');
    formData.set('fileName', 'crypto.csv');

    const { stageCryptoTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageCryptoTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: '2 lignes importées pour revue.',
      status: 'success',
    });
    expect(stageCryptoTaxImportCsvMock).toHaveBeenCalledWith({
      fileName: 'crypto.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: 'date,type,amount\n2026-01-01,BUY,1000',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects invalid CSV staging payloads before calling the service', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('csvText', 'too-short');

    const { stageCryptoTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageCryptoTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: 'Collez un CSV crypto valide avant de lancer l’import.',
      status: 'error',
    });
    expect(stageCryptoTaxImportCsvMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects CSV staging payloads over the explicit import limits', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set(
      'csvText',
      createTaxImportCsvWithDataRows(PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS + 1),
    );

    const { stageCryptoTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageCryptoTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE,
      status: 'error',
    });
    expect(stageCryptoTaxImportCsvMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns an error when the staged CSV account is inaccessible', async () => {
    stageCryptoTaxImportCsvMock.mockResolvedValue(null);
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('csvText', 'date,type,amount\n2026-01-01,BUY,1000');

    const { stageCryptoTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageCryptoTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message: 'Ce compte est introuvable.',
      status: 'error',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns CSV validation feedback when staging throws', async () => {
    const csvError = Object.assign(new Error('bad csv'), {
      code: 'CSV_INVALID_CLOSING_QUOTE',
      name: 'CsvError',
    });
    stageCryptoTaxImportCsvMock.mockRejectedValue(csvError);
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('csvText', 'date;type;montant\nbad');

    const { stageCryptoTaxImportCsvAction } =
      await import('./tax-import-actions');

    await expect(
      stageCryptoTaxImportCsvAction(initialState, formData),
    ).resolves.toEqual({
      message:
        'Le CSV crypto n’a pas pu être lu. Vérifiez les colonnes date, type, montant et frais.',
      status: 'error',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('applies one staged import batch and revalidates dependent pages', async () => {
    applyPortfolioTaxImportBatchMock.mockResolvedValue({
      appliedRows: 1,
      batchId: 'batch-1',
      failedRows: 0,
      ok: true,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');

    const { applyPortfolioTaxImportBatchAction } =
      await import('./tax-import-actions');

    await expect(
      applyPortfolioTaxImportBatchAction(initialState, formData),
    ).resolves.toEqual({
      message: '1 ligne appliquée.',
      status: 'success',
    });
    expect(applyPortfolioTaxImportBatchMock).toHaveBeenCalledWith({
      batchId: 'batch-1',
      profileId: 'profile-1',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-1');
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts');
  });

  it('blocks applying a staged fiscal import when tax imports are not included anymore', async () => {
    assertCanUseTaxImportsMock.mockResolvedValue({
      message: 'L’import CSV fiscal est réservé aux abonnés Essentiel et Pro.',
      ok: false,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');

    const { applyPortfolioTaxImportBatchAction } =
      await import('./tax-import-actions');

    await expect(
      applyPortfolioTaxImportBatchAction(initialState, formData),
    ).resolves.toEqual({
      message: 'L’import CSV fiscal est réservé aux abonnés Essentiel et Pro.',
      status: 'error',
    });

    expect(assertCanUseTaxImportsMock).toHaveBeenCalledWith('profile-1');
    expect(applyPortfolioTaxImportBatchMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects invalid apply payloads before calling the service', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');

    const { applyPortfolioTaxImportBatchAction } =
      await import('./tax-import-actions');

    await expect(
      applyPortfolioTaxImportBatchAction(initialState, formData),
    ).resolves.toEqual({
      message: 'L’import fiscal ciblé est invalide.',
      status: 'error',
    });
    expect(applyPortfolioTaxImportBatchMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns a stable error when the import batch is not applicable', async () => {
    applyPortfolioTaxImportBatchMock.mockResolvedValue({
      code: 'MISSING_ACCOUNT_SCOPE',
      ok: false,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');

    const { applyPortfolioTaxImportBatchAction } =
      await import('./tax-import-actions');

    await expect(
      applyPortfolioTaxImportBatchAction(initialState, formData),
    ).resolves.toEqual({
      message: 'Cet import doit être associé à un compte avant application.',
      status: 'error',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rethrows unexpected apply failures', async () => {
    applyPortfolioTaxImportBatchMock.mockRejectedValue(new Error('db down'));
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');

    const { applyPortfolioTaxImportBatchAction } =
      await import('./tax-import-actions');

    await expect(
      applyPortfolioTaxImportBatchAction(initialState, formData),
    ).rejects.toThrow('db down');
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects one staged import batch and revalidates dependent pages', async () => {
    rejectPortfolioTaxImportBatchMock.mockResolvedValue({
      batchId: 'batch-1',
      ignoredRows: 2,
      ok: true,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');

    const { rejectPortfolioTaxImportBatchAction } =
      await import('./tax-import-actions');

    await expect(
      rejectPortfolioTaxImportBatchAction(initialState, formData),
    ).resolves.toEqual({
      message: '2 lignes ignorées.',
      status: 'success',
    });
    expect(rejectPortfolioTaxImportBatchMock).toHaveBeenCalledWith({
      batchId: 'batch-1',
      profileId: 'profile-1',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-1');
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts');
  });

  it('rethrows unexpected reject failures', async () => {
    rejectPortfolioTaxImportBatchMock.mockRejectedValue(new Error('db down'));
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');

    const { rejectPortfolioTaxImportBatchAction } =
      await import('./tax-import-actions');

    await expect(
      rejectPortfolioTaxImportBatchAction(initialState, formData),
    ).rejects.toThrow('db down');
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects one staged import row and revalidates dependent pages', async () => {
    rejectPortfolioTaxImportRowMock.mockResolvedValue({
      batchId: 'batch-1',
      ok: true,
      rowId: 'row-1',
    });
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');
    formData.set('rowId', 'row-1');

    const { rejectPortfolioTaxImportRowAction } =
      await import('./tax-import-actions');

    await expect(
      rejectPortfolioTaxImportRowAction(initialState, formData),
    ).resolves.toEqual({
      message: 'Ligne ignorée.',
      status: 'success',
    });
    expect(rejectPortfolioTaxImportRowMock).toHaveBeenCalledWith({
      batchId: 'batch-1',
      profileId: 'profile-1',
      rowId: 'row-1',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-1');
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts');
  });

  it('rejects invalid import row payloads before calling the service', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('batchId', 'batch-1');

    const { rejectPortfolioTaxImportRowAction } =
      await import('./tax-import-actions');

    await expect(
      rejectPortfolioTaxImportRowAction(initialState, formData),
    ).resolves.toEqual({
      message: 'La ligne d’import fiscal ciblée est invalide.',
      status: 'error',
    });
    expect(rejectPortfolioTaxImportRowMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

function createImportBatch(): PortfolioTaxImportBatchSummary {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'crypto.csv',
    id: 'batch-1',
    kind: 'CRYPTO_CSV',
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: 2,
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}
