import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TAX_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type * as PortfolioTaxLotRepositoryModule from '../lots/portfolio-tax-lot-repository';
import type * as PortfolioTaxImportRepositoryModule from './portfolio-tax-import-repository';
import type * as PortfolioPositionRepositoryModule from '../../portfolio-position-repository';

type CreatePortfolioTaxImportBatchMock =
  typeof PortfolioTaxImportRepositoryModule.createPrismaPortfolioTaxImportBatch;
type ApplyPortfolioTaxImportBatchTransactionMock =
  typeof PortfolioTaxImportRepositoryModule.applyPrismaPortfolioTaxImportBatchTransaction;
type GetPortfolioTaxImportBatchWithRowsMock =
  typeof PortfolioTaxImportRepositoryModule.getPrismaPortfolioTaxImportBatchWithRowsForProfile;
type UpdatePortfolioTaxImportBatchStatusMock =
  typeof PortfolioTaxImportRepositoryModule.updatePrismaPortfolioTaxImportBatchStatus;
type UpdatePortfolioTaxImportRowsStatusMock =
  typeof PortfolioTaxImportRepositoryModule.updatePrismaPortfolioTaxImportRowsStatus;
type CreatePortfolioTaxLotMock =
  typeof PortfolioTaxLotRepositoryModule.createPrismaPortfolioTaxLot;
type FindDuplicatePortfolioTaxLotMock =
  typeof PortfolioTaxLotRepositoryModule.findPrismaDuplicatePortfolioTaxLotForProfile;
type FindPortfolioPositionByLabelMock =
  typeof PortfolioPositionRepositoryModule.findPrismaPortfolioPositionByLabelForProfileAndAccount;

const createPrismaPortfolioTaxImportBatchMock =
  jest.fn() as jest.MockedFunction<CreatePortfolioTaxImportBatchMock>;
const applyPrismaPortfolioTaxImportBatchTransactionMock =
  jest.fn() as jest.MockedFunction<ApplyPortfolioTaxImportBatchTransactionMock>;
const getPrismaPortfolioTaxImportBatchWithRowsForProfileMock =
  jest.fn() as jest.MockedFunction<GetPortfolioTaxImportBatchWithRowsMock>;
const updatePrismaPortfolioTaxImportBatchStatusMock =
  jest.fn() as jest.MockedFunction<UpdatePortfolioTaxImportBatchStatusMock>;
const updatePrismaPortfolioTaxImportRowsStatusMock =
  jest.fn() as jest.MockedFunction<UpdatePortfolioTaxImportRowsStatusMock>;
const createPrismaPortfolioTaxLotMock =
  jest.fn() as jest.MockedFunction<CreatePortfolioTaxLotMock>;
const findPrismaDuplicatePortfolioTaxLotForProfileMock =
  jest.fn() as jest.MockedFunction<FindDuplicatePortfolioTaxLotMock>;
const findPrismaPortfolioPositionByLabelForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPortfolioPositionByLabelMock>;
const findTaxLotBySourceImportRowIdMock =
  jest.fn<(sourceImportRowId: string) => Promise<{ id: string } | null>>();

jest.mock('./portfolio-tax-import-repository', () => ({
  applyPrismaPortfolioTaxImportBatchTransaction:
    applyPrismaPortfolioTaxImportBatchTransactionMock,
  createPrismaPortfolioTaxImportBatch: createPrismaPortfolioTaxImportBatchMock,
  getPrismaPortfolioTaxImportBatchWithRowsForProfile:
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock,
  updatePrismaPortfolioTaxImportBatchStatus:
    updatePrismaPortfolioTaxImportBatchStatusMock,
  updatePrismaPortfolioTaxImportRowsStatus:
    updatePrismaPortfolioTaxImportRowsStatusMock,
}));

jest.mock('../lots/portfolio-tax-lot-repository', () => ({
  createPrismaPortfolioTaxLot: createPrismaPortfolioTaxLotMock,
  findPrismaDuplicatePortfolioTaxLotForProfile:
    findPrismaDuplicatePortfolioTaxLotForProfileMock,
}));

jest.mock('../../portfolio-position-repository', () => ({
  findPrismaPortfolioPositionByLabelForProfileAndAccount:
    findPrismaPortfolioPositionByLabelForProfileAndAccountMock,
}));

describe('portfolio tax import services', () => {
  beforeEach(() => {
    createPrismaPortfolioTaxImportBatchMock.mockReset();
    applyPrismaPortfolioTaxImportBatchTransactionMock.mockReset();
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockReset();
    updatePrismaPortfolioTaxImportBatchStatusMock.mockReset();
    updatePrismaPortfolioTaxImportRowsStatusMock.mockReset();
    createPrismaPortfolioTaxLotMock.mockReset();
    findPrismaDuplicatePortfolioTaxLotForProfileMock.mockReset();
    findPrismaDuplicatePortfolioTaxLotForProfileMock.mockResolvedValue(null);
    findPrismaPortfolioPositionByLabelForProfileAndAccountMock.mockReset();
    findTaxLotBySourceImportRowIdMock.mockReset();
    findTaxLotBySourceImportRowIdMock.mockResolvedValue(null);
    applyPrismaPortfolioTaxImportBatchTransactionMock.mockImplementation(
      async (input, applyBatch) => {
        const batch =
          await getPrismaPortfolioTaxImportBatchWithRowsForProfileMock(input);

        if (!batch) {
          return null;
        }

        return applyBatch({
          batch,
          createPortfolioTaxLot: createPrismaPortfolioTaxLotMock,
          findDuplicatePortfolioTaxLot:
            findPrismaDuplicatePortfolioTaxLotForProfileMock,
          findPortfolioPositionByLabel:
            findPrismaPortfolioPositionByLabelForProfileAndAccountMock,
          findTaxLotBySourceImportRowId: findTaxLotBySourceImportRowIdMock,
          updateBatchStatus(status) {
            return updatePrismaPortfolioTaxImportBatchStatusMock({
              batchId: input.batchId,
              profileId: input.profileId,
              status,
            });
          },
          updateRowsStatus(rowInput) {
            return updatePrismaPortfolioTaxImportRowsStatusMock({
              ...rowInput,
              batchId: input.batchId,
              profileId: input.profileId,
            });
          },
        });
      },
    );
  });

  it('stages parsed crypto CSV rows into an import batch', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'crypto.csv',
      id: 'batch-1',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageCryptoTaxImportCsv } = await import('./portfolio-tax-imports');

    await expect(
      stageCryptoTaxImportCsv({
        fileName: 'crypto.csv',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Frais',
          '2026-01-10;Achat;1000.00;12.50',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-1' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'crypto.csv',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        metadata: { parser: 'CRYPTO_CSV_V1' },
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              amount: '1000.00',
            }),
            rowIndex: 1,
          }),
        ],
      }),
    );
  });

  it('marks crypto disposal imports with fees above proceeds as errors', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'crypto.csv',
      id: 'batch-1',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageCryptoTaxImportCsv } = await import('./portfolio-tax-imports');

    await expect(
      stageCryptoTaxImportCsv({
        fileName: 'crypto.csv',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Frais;Prix total acquisition portefeuille;Valeur portefeuille avant cession',
          '2026-03-18;Cession;100.00;120.00;600.00;1000.00',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-1' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Cession crypto invalide : les frais ne peuvent pas dépasser le montant de cession.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('marks crypto disposal imports above portfolio value as errors', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'crypto.csv',
      id: 'batch-1',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageCryptoTaxImportCsv } = await import('./portfolio-tax-imports');

    await expect(
      stageCryptoTaxImportCsv({
        fileName: 'crypto.csv',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Frais;Prix total acquisition portefeuille;Valeur portefeuille avant cession',
          '2026-03-18;Cession;1200.00;100.00;600.00;1000.00',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-1' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Cession crypto invalide : le montant net cédé ne peut pas dépasser la valeur du portefeuille avant cession.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('stages parsed CTO CSV rows into a brokerage import batch', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'cto.csv',
      id: 'batch-cto',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
      portfolioAccountId: 'account-cto',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageBrokerageTaxImportCsv } =
      await import('./portfolio-tax-imports');

    await expect(
      stageBrokerageTaxImportCsv({
        fileName: 'cto.csv',
        portfolioAccountId: 'account-cto',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Prix de revient;Frais',
          '2026-01-10;Achat;1000.00;980.00;12.50',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-cto' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'cto.csv',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
        metadata: { parser: 'BROKERAGE_CSV_V1' },
        portfolioAccountId: 'account-cto',
        profileId: 'profile-1',
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              costBasisAmount: '980.00',
              kind: 'SECURITY_ACQUISITION',
              productType: 'SECURITY',
            }),
            rowIndex: 1,
          }),
        ],
      }),
    );
  });

  it('marks CTO disposal imports without disposed cost basis as errors', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'cto.csv',
      id: 'batch-cto',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
      portfolioAccountId: 'account-cto',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageBrokerageTaxImportCsv } =
      await import('./portfolio-tax-imports');

    await expect(
      stageBrokerageTaxImportCsv({
        fileName: 'cto.csv',
        portfolioAccountId: 'account-cto',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Frais',
          '2026-01-10;Vente;1000.00;12.50',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-cto' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Cession CTO invalide : renseignez le prix de revient cédé pour appliquer cette ligne.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('marks staged rows with unmatched position labels as errors', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'cto.csv',
      id: 'batch-cto',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
      portfolioAccountId: 'account-cto',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    findPrismaPortfolioPositionByLabelForProfileAndAccountMock.mockResolvedValueOnce(
      null,
    );
    const { stageBrokerageTaxImportCsv } =
      await import('./portfolio-tax-imports');

    await expect(
      stageBrokerageTaxImportCsv({
        fileName: 'cto.csv',
        portfolioAccountId: 'account-cto',
        profileId: 'profile-1',
        text: [
          'date;type;position;montant;prix de revient;frais;note',
          '2026-05-12;achat;ETF introuvable;1000,00;980,00;12,50;ETF',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-cto' });
    expect(
      findPrismaPortfolioPositionByLabelForProfileAndAccountMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-cto',
      label: 'ETF introuvable',
      profileId: 'profile-1',
    });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Support introuvable : corrigez le libellé de support dans le CSV ou laissez la colonne vide.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('marks staged rows that duplicate existing fiscal history as errors', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'crypto.csv',
      id: 'batch-crypto',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
      portfolioAccountId: 'account-crypto',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    findPrismaDuplicatePortfolioTaxLotForProfileMock.mockResolvedValueOnce({
      acquiredAt: new Date('2026-05-12T00:00:00.000Z'),
      amount: '1000.00',
      availableAt: null,
      costBasisAmount: '1000.00',
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      currency: 'EUR',
      disposedAt: null,
      feeAmount: '20.00',
      id: 'tax-lot-1',
      kind: 'CRYPTO_ACQUISITION',
      metadata: null,
      notes: null,
      portfolioAccountId: 'account-crypto',
      portfolioPositionId: null,
      productType: 'CRYPTO_ASSET',
      quantity: null,
      socialContributionsPaidAmount: null,
      sourceImportRowId: null,
      sourceTransactionId: null,
      taxableProductAmount: null,
      taxRegime: 'CAPITAL_GAINS',
      unitPrice: null,
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageCryptoTaxImportCsv } = await import('./portfolio-tax-imports');

    await expect(
      stageCryptoTaxImportCsv({
        fileName: 'crypto.csv',
        portfolioAccountId: 'account-crypto',
        profileId: 'profile-1',
        text: [
          'date;type;montant;frais;note',
          '2026-05-12;achat;1000,00;20,00;Acquisition BTC',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-crypto' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Donnée fiscale déjà présente : ignorez cette ligne ou corrigez le CSV.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('stages parsed assurance-vie CSV rows into an import batch', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'assurance-vie.csv',
      id: 'batch-av',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.lifeInsuranceCsv,
      portfolioAccountId: 'account-av',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageLifeInsuranceTaxImportCsv } =
      await import('./portfolio-tax-imports');

    await expect(
      stageLifeInsuranceTaxImportCsv({
        fileName: 'assurance-vie.csv',
        portfolioAccountId: 'account-av',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Support',
          '2026-01-10;Produit taxable;800.00;Unités de compte',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-av' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'assurance-vie.csv',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.lifeInsuranceCsv,
        metadata: { parser: 'LIFE_INSURANCE_CSV_V1' },
        portfolioAccountId: 'account-av',
        profileId: 'profile-1',
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              kind: 'LIFE_INSURANCE_PRODUCT',
              productType: 'UNIT_LINKED',
              taxableProductAmount: '800.00',
            }),
            rowIndex: 1,
          }),
        ],
      }),
    );
  });

  it('stages parsed employee savings CSV rows into an import batch', async () => {
    createPrismaPortfolioTaxImportBatchMock.mockResolvedValueOnce({
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      fileName: 'pee.csv',
      id: 'batch-pee',
      kind: PORTFOLIO_TAX_IMPORT_KINDS.employeeSavingsCsv,
      portfolioAccountId: 'account-pee',
      profileId: 'profile-1',
      rowCount: 1,
      status: 'STAGED',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    const { stageEmployeeSavingsTaxImportCsv } =
      await import('./portfolio-tax-imports');

    await expect(
      stageEmployeeSavingsTaxImportCsv({
        fileName: 'pee.csv',
        portfolioAccountId: 'account-pee',
        profileId: 'profile-1',
        text: [
          'Date;Type;Montant;Date de disponibilité;Position',
          '2026-01-10;Participation;1200.00;2031-01-10;PEE World',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({ id: 'batch-pee' });
    expect(createPrismaPortfolioTaxImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'pee.csv',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.employeeSavingsCsv,
        metadata: { parser: 'EMPLOYEE_SAVINGS_CSV_V1' },
        portfolioAccountId: 'account-pee',
        profileId: 'profile-1',
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              availableAt: '2031-01-10',
              kind: 'EMPLOYEE_SAVINGS_PAYMENT',
              productType: 'EMPLOYEE_SAVINGS_UNIT',
              taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
            }),
            rowIndex: 1,
          }),
        ],
      }),
    );
  });

  it('applies ready import rows as fiscal history entries', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-1',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1000.00',
              costBasisAmount: '1000.00',
              feeAmount: '12.50',
              kind: 'CRYPTO_ACQUISITION',
              positionLabel: 'Bitcoin',
              productType: 'CRYPTO_ASSET',
              quantity: '0.025',
              taxRegime: 'CAPITAL_GAINS',
              unitPrice: '40000.00',
            },
            rawData: { Montant: '1000,00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    createPrismaPortfolioTaxLotMock.mockResolvedValueOnce({
      acquiredAt: new Date('2026-01-10T00:00:00.000Z'),
      amount: '1000.00',
      availableAt: null,
      costBasisAmount: '1000.00',
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      currency: 'EUR',
      disposedAt: null,
      feeAmount: '12.50',
      id: 'tax-lot-1',
      kind: 'CRYPTO_ACQUISITION',
      metadata: null,
      notes: null,
      portfolioAccountId: 'account-1',
      portfolioPositionId: null,
      productType: 'CRYPTO_ASSET',
      quantity: '0.025',
      socialContributionsPaidAmount: null,
      sourceImportRowId: null,
      sourceTransactionId: null,
      taxableProductAmount: null,
      taxRegime: 'CAPITAL_GAINS',
      unitPrice: '40000.00',
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    findPrismaPortfolioPositionByLabelForProfileAndAccountMock.mockResolvedValueOnce(
      { id: 'position-btc' },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 1,
      batchId: 'batch-1',
      failedRows: 0,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).toHaveBeenCalledWith(
      expect.objectContaining({
        costBasisAmount: '1000.00',
        feeAmount: '12.50',
        kind: 'CRYPTO_ACQUISITION',
        portfolioAccountId: 'account-1',
        portfolioPositionId: 'position-btc',
        profileId: 'profile-1',
        quantity: '0.025',
        sourceImportRowId: 'row-1',
        unitPrice: '40000.00',
      }),
    );
    expect(
      findPrismaPortfolioPositionByLabelForProfileAndAccountMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      label: 'Bitcoin',
      profileId: 'profile-1',
    });
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rowIds: ['row-1'],
        status: 'APPLIED',
      }),
    );
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'APPLIED' }),
    );
  });

  it('treats already-applied ready rows as idempotent no-ops', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-1',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1000.00',
              costBasisAmount: '1000.00',
              kind: 'CRYPTO_ACQUISITION',
              productType: 'CRYPTO_ASSET',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Montant: '1000,00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    findTaxLotBySourceImportRowIdMock.mockResolvedValueOnce({
      id: 'tax-lot-1',
    });
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 1,
      batchId: 'batch-1',
      failedRows: 0,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(
      findPrismaDuplicatePortfolioTaxLotForProfileMock,
    ).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rowIds: ['row-1'],
        status: 'APPLIED',
      }),
    );
  });

  it('applies ready employee savings rows with availability dates', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'pee.csv',
        id: 'batch-pee',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.employeeSavingsCsv,
        portfolioAccountId: 'account-pee',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-pee',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1200.00',
              availableAt: '2031-01-10',
              kind: 'EMPLOYEE_SAVINGS_PAYMENT',
              positionLabel: 'PEE World',
              productType: 'EMPLOYEE_SAVINGS_UNIT',
              taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
            },
            rawData: { Montant: '1200.00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    createPrismaPortfolioTaxLotMock.mockResolvedValueOnce({
      acquiredAt: new Date('2026-01-10T00:00:00.000Z'),
      amount: '1200.00',
      availableAt: new Date('2031-01-10T00:00:00.000Z'),
      costBasisAmount: null,
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      currency: 'EUR',
      disposedAt: null,
      feeAmount: null,
      id: 'tax-lot-pee',
      kind: 'EMPLOYEE_SAVINGS_PAYMENT',
      metadata: null,
      notes: null,
      portfolioAccountId: 'account-pee',
      portfolioPositionId: 'position-pee',
      productType: 'EMPLOYEE_SAVINGS_UNIT',
      quantity: null,
      socialContributionsPaidAmount: null,
      sourceImportRowId: null,
      sourceTransactionId: null,
      taxableProductAmount: null,
      taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
      unitPrice: null,
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    findPrismaPortfolioPositionByLabelForProfileAndAccountMock.mockResolvedValueOnce(
      { id: 'position-pee' },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-pee',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 1,
      batchId: 'batch-pee',
      failedRows: 0,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).toHaveBeenCalledWith(
      expect.objectContaining({
        availableAt: new Date('2031-01-10T00:00:00.000Z'),
        kind: 'EMPLOYEE_SAVINGS_PAYMENT',
        portfolioAccountId: 'account-pee',
        portfolioPositionId: 'position-pee',
        productType: 'EMPLOYEE_SAVINGS_UNIT',
        profileId: 'profile-1',
        taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
      }),
    );
  });

  it('fails ready employee savings payment rows missing availability dates', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'pee.csv',
        id: 'batch-pee',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.employeeSavingsCsv,
        portfolioAccountId: 'account-pee',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-pee',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1200.00',
              kind: 'EMPLOYEE_SAVINGS_PAYMENT',
              productType: 'EMPLOYEE_SAVINGS_UNIT',
              taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
            },
            rawData: { Montant: '1200.00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-pee',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage:
          'Versement épargne salariale invalide : renseignez la date de disponibilité (date de disponibilité/available at).',
        rowIds: ['row-pee'],
        status: 'ERROR',
      }),
    );
  });

  it('fails ready rows that duplicate existing fiscal history', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-1',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1000.00',
              costBasisAmount: '1000.00',
              feeAmount: '12.50',
              kind: 'CRYPTO_ACQUISITION',
              productType: 'CRYPTO_ASSET',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Montant: '1000,00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    findPrismaDuplicatePortfolioTaxLotForProfileMock.mockResolvedValueOnce({
      acquiredAt: new Date('2026-01-10T00:00:00.000Z'),
      amount: '1000.00',
      availableAt: null,
      costBasisAmount: '1000.00',
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      currency: 'EUR',
      disposedAt: null,
      feeAmount: '12.50',
      id: 'tax-lot-1',
      kind: 'CRYPTO_ACQUISITION',
      metadata: null,
      notes: null,
      portfolioAccountId: 'account-1',
      portfolioPositionId: null,
      productType: 'CRYPTO_ASSET',
      quantity: null,
      socialContributionsPaidAmount: null,
      sourceImportRowId: null,
      sourceTransactionId: null,
      taxableProductAmount: null,
      taxRegime: 'CAPITAL_GAINS',
      unitPrice: null,
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage:
          'Donnée fiscale déjà présente : ignorez cette ligne ou corrigez le CSV.',
        rowIds: ['row-1'],
        status: 'ERROR',
      }),
    );
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'FAILED' }),
    );
  });

  it('keeps invalid ready rows as failed during apply', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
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
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'FAILED' }),
    );
  });

  it('rejects ready rows with impossible normalized dates during apply', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-1',
            normalizedData: {
              acquiredAt: '2026-02-31',
              amount: '1000.00',
              kind: 'CRYPTO_ACQUISITION',
              productType: 'CRYPTO_ASSET',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Date: '2026-02-31' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage: 'Donnée normalisée invalide.',
        rowIds: ['row-1'],
        status: 'ERROR',
      }),
    );
  });

  it('fails ready rows whose provided position label cannot be matched', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'cto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-1',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1000.00',
              costBasisAmount: '1000.00',
              kind: 'SECURITY_ACQUISITION',
              positionLabel: 'Unknown ETF',
              productType: 'SECURITY',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Position: 'Unknown ETF' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    findPrismaPortfolioPositionByLabelForProfileAndAccountMock.mockResolvedValueOnce(
      null,
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage:
          'Support introuvable : corrigez le libellé de support dans le CSV ou laissez la colonne vide.',
        rowIds: ['row-1'],
        status: 'ERROR',
      }),
    );
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'FAILED' }),
    );
  });

  it('keeps batches with pre-existing row errors failed during apply', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: 'Date invalide',
            id: 'row-error',
            normalizedData: null,
            rawData: { Date: 'bad-date' },
            rowIndex: 1,
            status: 'ERROR',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(
      updatePrismaPortfolioTaxImportRowsStatusMock,
    ).not.toHaveBeenCalledWith(
      expect.objectContaining({ rowIds: ['row-error'] }),
    );
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'FAILED' }),
    );
  });

  it('rejects non-applied rows from one staged import batch', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 2,
        rows: [
          {
            errorMessage: null,
            id: 'row-ready',
            normalizedData: { amount: '1000.00' },
            rawData: { Montant: '1000,00' },
            rowIndex: 1,
            status: 'READY',
          },
          {
            errorMessage: null,
            id: 'row-applied',
            normalizedData: { amount: '2000.00' },
            rawData: { Montant: '2000,00' },
            rowIndex: 2,
            status: 'APPLIED',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { rejectPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      rejectPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      batchId: 'batch-1',
      ignoredRows: 1,
      ok: true,
    });
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rowIds: ['row-ready'],
        status: 'IGNORED',
      }),
    );
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'REJECTED' }),
    );
  });

  it('ignores one import row without rejecting the whole batch', async () => {
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    const { rejectPortfolioTaxImportRow } =
      await import('./portfolio-tax-imports');

    await expect(
      rejectPortfolioTaxImportRow({
        batchId: 'batch-1',
        profileId: 'profile-1',
        rowId: 'row-error',
      }),
    ).resolves.toEqual({
      batchId: 'batch-1',
      ok: true,
      rowId: 'row-error',
    });
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rowIds: ['row-error'],
        status: 'IGNORED',
      }),
    );
    expect(
      updatePrismaPortfolioTaxImportBatchStatusMock,
    ).not.toHaveBeenCalled();
  });

  it('applies ready rows when other rows have already been ignored', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 2,
        rows: [
          {
            errorMessage: null,
            id: 'row-ready',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1000.00',
              costBasisAmount: '1000.00',
              kind: 'CRYPTO_ACQUISITION',
              productType: 'CRYPTO_ASSET',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Montant: '1000,00' },
            rowIndex: 1,
            status: 'READY',
          },
          {
            errorMessage: 'Date invalide',
            id: 'row-ignored',
            normalizedData: null,
            rawData: { Date: 'bad-date' },
            rowIndex: 2,
            status: 'IGNORED',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    createPrismaPortfolioTaxLotMock.mockResolvedValueOnce({
      acquiredAt: new Date('2026-01-10T00:00:00.000Z'),
      amount: '1000.00',
      availableAt: null,
      costBasisAmount: '1000.00',
      createdAt: new Date('2026-05-12T00:00:00.000Z'),
      currency: 'EUR',
      disposedAt: null,
      feeAmount: null,
      id: 'tax-lot-1',
      kind: 'CRYPTO_ACQUISITION',
      metadata: null,
      notes: null,
      portfolioAccountId: 'account-1',
      portfolioPositionId: null,
      productType: 'CRYPTO_ASSET',
      quantity: null,
      socialContributionsPaidAmount: null,
      sourceImportRowId: null,
      sourceTransactionId: null,
      taxableProductAmount: null,
      taxRegime: 'CAPITAL_GAINS',
      unitPrice: null,
      updatedAt: new Date('2026-05-12T00:00:00.000Z'),
    });
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 1,
      batchId: 'batch-1',
      failedRows: 0,
      ok: true,
    });
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'APPLIED' }),
    );
  });

  it('rejects incoherent crypto disposal data while applying staged rows', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-invalid',
            normalizedData: {
              acquiredAt: '2026-03-18',
              amount: '100.00',
              feeAmount: '120.00',
              kind: 'CRYPTO_DISPOSAL',
              metadata: {
                cryptoDisposal: {
                  globalAcquisitionCostAmount: '600.00',
                  globalPortfolioValueBeforeDisposalAmount: '1000.00',
                },
              },
              productType: 'CRYPTO_ASSET',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Montant: '100.00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 0,
      batchId: 'batch-1',
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage:
          'Cession crypto invalide : les frais ne peuvent pas dépasser le montant de cession.',
        rowIds: ['row-invalid'],
        status: 'ERROR',
      }),
    );
    expect(updatePrismaPortfolioTaxImportBatchStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'FAILED' }),
    );
  });

  it('rejects ready rows with non-positive normalized amounts during apply', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'crypto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-zero-amount',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '0.00',
              kind: 'CRYPTO_ACQUISITION',
              productType: 'CRYPTO_ASSET',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Montant: '0.00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage:
          'Donnée fiscale invalide : renseignez un montant strictement positif.',
        rowIds: ['row-zero-amount'],
        status: 'ERROR',
      }),
    );
  });

  it('rejects ready rows with non-positive normalized market data during apply', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'cto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-zero-quantity',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1000.00',
              costBasisAmount: '1000.00',
              kind: 'SECURITY_ACQUISITION',
              productType: 'SECURITY',
              quantity: '0',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { Quantité: '0' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage:
          'Donnée fiscale invalide : la quantité doit être strictement positive.',
        rowIds: ['row-zero-quantity'],
        status: 'ERROR',
      }),
    );
  });

  it('rejects ready rows with non-positive normalized cost basis during apply', async () => {
    getPrismaPortfolioTaxImportBatchWithRowsForProfileMock.mockResolvedValueOnce(
      {
        createdAt: new Date('2026-05-12T00:00:00.000Z'),
        fileName: 'cto.csv',
        id: 'batch-1',
        kind: PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        rowCount: 1,
        rows: [
          {
            errorMessage: null,
            id: 'row-zero-cost-basis',
            normalizedData: {
              acquiredAt: '2026-01-10',
              amount: '1000.00',
              costBasisAmount: '0.00',
              kind: 'SECURITY_ACQUISITION',
              productType: 'SECURITY',
              taxRegime: 'CAPITAL_GAINS',
            },
            rawData: { 'Prix de revient': '0.00' },
            rowIndex: 1,
            status: 'READY',
          },
        ],
        status: 'STAGED',
        updatedAt: new Date('2026-05-12T00:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTaxImportRowsStatusMock.mockResolvedValue(1);
    updatePrismaPortfolioTaxImportBatchStatusMock.mockResolvedValue(true);
    const { applyPortfolioTaxImportBatch } =
      await import('./portfolio-tax-imports');

    await expect(
      applyPortfolioTaxImportBatch({
        batchId: 'batch-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      appliedRows: 0,
      failedRows: 1,
      ok: true,
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTaxImportRowsStatusMock).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage:
          'Donnée fiscale invalide : le prix de revient doit être strictement positif.',
        rowIds: ['row-zero-cost-basis'],
        status: 'ERROR',
      }),
    );
  });
});
