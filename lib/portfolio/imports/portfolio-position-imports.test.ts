import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_IMPORT_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';
import type {
  ApplyPortfolioImportBatchTransactionContext,
  CreatePortfolioImportBatchInput,
  PortfolioImportBatchSummary,
  PortfolioImportBatchWithRows,
} from './portfolio-import-repository';

type MockPortfolioImportTransaction = {
  portfolioPosition: { findMany: () => Promise<[]> };
  portfolioAccount: {
    findFirst: (input: unknown) => Promise<{ id: string; kind: 'PEA' } | null>;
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
const createPrismaPortfolioPositionInTransactionMock =
  jest.fn<
    (
      transaction: unknown,
      input: unknown,
    ) => Promise<PortfolioPositionSummary | null>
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
  createPrismaPortfolioPositionInTransaction:
    createPrismaPortfolioPositionInTransactionMock,
  listPrismaPortfolioPositionsByAccountIdForProfile:
    listPrismaPortfolioPositionsByAccountIdForProfileMock,
}));
jest.mock('./portfolio-import-repository', () => ({
  applyPrismaPortfolioImportBatchTransaction:
    applyPrismaPortfolioImportBatchTransactionMock,
  createPrismaPortfolioImportBatch: createPrismaPortfolioImportBatchMock,
}));

describe('portfolio position imports', () => {
  it.each(Object.values(PORTFOLIO_ACCOUNT_KINDS))(
    'stages the contextual example as ready for %s',
    async (kind) => {
      const { getPortfolioImportCopy } =
        await import('@/app/accounts/[accountId]/_components/portfolio-import-copy');
      const { stagePortfolioPositionsCsv } =
        await import('./portfolio-position-imports');
      findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(
        createAccount({ kind }),
      );
      listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue(
        [],
      );
      await stagePortfolioPositionsCsv({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: getPortfolioImportCopy(PORTFOLIO_IMPORT_KINDS.positionsCsv, kind)
          .template,
      });
      expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
        expect.objectContaining({
          rows: [expect.objectContaining({ status: 'READY' })],
        }),
      );
    },
  );

  it('stages the downloadable example as one valid position on an empty account', async () => {
    const { importKindCopy } =
      await import('@/app/accounts/[accountId]/_components/portfolio-import-copy');
    const { stagePortfolioPositionsCsv } =
      await import('./portfolio-position-imports');
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([]);
    await expect(
      stagePortfolioPositionsCsv({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: importKindCopy[PORTFOLIO_IMPORT_KINDS.positionsCsv].template,
      }),
    ).resolves.toMatchObject({ rowCount: 1 });
    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            status: 'READY',
            normalizedData: expect.objectContaining({ assetType: 'ETF' }),
          }),
        ],
      }),
    );
  });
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

  it('stages new positions and blocks duplicates by label or ISIN', async () => {
    const { stagePortfolioPositionsCsv } =
      await import('./portfolio-position-imports');

    await expect(
      stagePortfolioPositionsCsv({
        fileName: 'positions.csv',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: [
          'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
          createPositionCsvRow({
            asset_type: 'ETF',
            fund_provider: 'Amundi',
            fund_share_class: 'C',
            isin: 'FR0000000002',
            position_label: 'ETF Europe',
            symbol: 'CEU',
          }),
          createPositionCsvRow({
            asset_type: 'ETF',
            position_label: 'ETF World',
            symbol: 'CW8',
          }),
          createPositionCsvRow({
            asset_type: 'ETF',
            isin: 'FR0000000001',
            position_label: 'Autre ETF',
            symbol: 'CW8',
          }),
        ].join('\n'),
      }),
    ).resolves.toMatchObject({
      kind: PORTFOLIO_IMPORT_KINDS.positionsCsv,
      rowCount: 3,
    });
    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              assetType: 'ETF',
              label: 'ETF Europe',
              symbol: 'CEU',
            }),
            status: 'READY',
          }),
          expect.objectContaining({
            errorMessage:
              'Un support existe déjà avec ce libellé sur ce compte.',
            status: 'ERROR',
          }),
          expect.objectContaining({
            errorMessage: 'Un support existe déjà avec cet ISIN sur ce compte.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('blocks account-incompatible position types during staging', async () => {
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(
      createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        name: 'Assurance-vie',
      }),
    );
    const { stagePortfolioPositionsCsv } =
      await import('./portfolio-position-imports');

    await stagePortfolioPositionsCsv({
      fileName: 'positions.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
        createPositionCsvRow({
          asset_type: 'CRYPTO',
          position_label: 'Bitcoin',
          symbol: 'BTC',
        }),
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Ce type de support n’est pas disponible pour ce compte.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('accepts zero coupon rates for bond support imports', async () => {
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValueOnce(
      createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        name: 'CTO',
      }),
    );
    const { stagePortfolioPositionsCsv } =
      await import('./portfolio-position-imports');

    await stagePortfolioPositionsCsv({
      fileName: 'positions.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
        createPositionCsvRow({
          asset_type: 'BOND',
          bond_coupon_rate: '0',
          bond_issuer: 'État français',
          bond_maturity_date: '2030-01-01',
          bond_nominal_value: '1000',
          isin: 'FR0000000003',
          position_label: 'Zéro coupon 2030',
        }),
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              assetType: 'BOND',
              bondCouponRate: '0.0000',
            }),
            status: 'READY',
          }),
        ],
      }),
    );
  });

  it('rejects bond coupon rates above 100 during staging', async () => {
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValueOnce(
      createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        name: 'CTO',
      }),
    );
    const { stagePortfolioPositionsCsv } =
      await import('./portfolio-position-imports');

    await stagePortfolioPositionsCsv({
      fileName: 'positions.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
        createPositionCsvRow({
          asset_type: 'BOND',
          bond_coupon_rate: '120',
          bond_issuer: 'Etat francais',
          bond_maturity_date: '2030-01-01',
          bond_nominal_value: '1000',
          isin: 'FR0000000003',
          position_label: 'Obligation invalide',
        }),
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Ligne invalide : le coupon annuel (bond_coupon_rate) doit être vide ou compris entre 0 et 100.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('applies ready positions transactionally through the position repository', async () => {
    const batch = createBatchWithRows([
      {
        id: 'row-ready',
        normalizedData: {
          accountId: 'account-1',
          assetType: 'ETF',
          bondCouponRate: null,
          bondIssuer: null,
          bondMaturityDate: null,
          bondNominalValue: null,
          cryptoCustody: null,
          cryptoNetwork: null,
          fundProvider: null,
          fundShareClass: null,
          isin: 'FR0000000002',
          label: 'ETF Europe',
          profileId: 'profile-1',
          scpiSharePrice: null,
          scpiWithdrawalPrice: null,
          symbol: 'CEU',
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
      portfolioPosition: { findMany: async () => [] },
      portfolioAccount: {
        findFirst: jest.fn(async () => ({
          id: 'account-1',
          kind: 'PEA' as const,
        })),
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
    createPrismaPortfolioPositionInTransactionMock.mockResolvedValue(
      createPosition({ id: 'position-created', label: 'ETF Europe' }),
    );
    const { applyPortfolioPositionsImportBatch } =
      await import('./portfolio-position-imports');

    await expect(
      applyPortfolioPositionsImportBatch({
        batchId: 'batch-1',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toEqual({
      appliedRows: 1,
      batchId: 'batch-1',
      failedRows: 0,
      ok: true,
    });
    expect(createPrismaPortfolioPositionInTransactionMock).toHaveBeenCalledWith(
      transaction,
      expect.objectContaining({
        assetType: 'ETF',
        isin: 'FR0000000002',
        label: 'ETF Europe',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        symbol: 'CEU',
      }),
    );
    expect(updateRowsStatus).toHaveBeenCalledWith({
      rowIds: ['row-ready'],
      status: 'APPLIED',
    });
    expect(updateBatchStatus).toHaveBeenCalledWith('APPLIED');
  });
});

function createAccount(
  overrides: Partial<PortfolioAccountSummary> = {},
): PortfolioAccountSummary {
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
    ...overrides,
  };
}

function createPositionCsvRow(
  values: Partial<Record<(typeof POSITION_CSV_HEADERS)[number], string>>,
) {
  return POSITION_CSV_HEADERS.map((header) => values[header] ?? '').join(';');
}

const POSITION_CSV_HEADERS = [
  'position_label',
  'asset_type',
  'symbol',
  'isin',
  'fund_provider',
  'fund_share_class',
  'notes',
  'scpi_share_price',
  'scpi_withdrawal_price',
  'bond_issuer',
  'bond_nominal_value',
  'bond_coupon_rate',
  'bond_maturity_date',
  'crypto_network',
  'crypto_custody',
] as const;

function createPosition(
  overrides: Partial<PortfolioPositionSummary> = {},
): PortfolioPositionSummary {
  return {
    assetType: 'ETF',
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    id: 'position-1',
    isin: 'FR0000000001',
    isArchived: false,
    label: 'ETF World',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: 'CW8',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createBatchWithRows(
  rows: Array<{
    id: string;
    normalizedData: PortfolioImportBatchWithRows['rows'][number]['normalizedData'];
    status: PortfolioImportBatchWithRows['rows'][number]['status'];
  }>,
): PortfolioImportBatchWithRows {
  return {
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    fileName: 'positions.csv',
    id: 'batch-1',
    kind: PORTFOLIO_IMPORT_KINDS.positionsCsv,
    portfolioAccountId: 'account-1',
    profileId: 'profile-1',
    rowCount: rows.length,
    rows: rows.map((row, index) => ({
      errorMessage: null,
      externalId: null,
      id: row.id,
      normalizedData: row.normalizedData,
      rawData: {},
      rowHash: null,
      rowIndex: index + 1,
      status: row.status,
    })),
    status: 'STAGED',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
  };
}
