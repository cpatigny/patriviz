import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';
import type {
  ApplyPortfolioImportBatchTransactionContext,
  CreatePortfolioImportBatchInput,
  PortfolioImportBatchSummary,
  PortfolioImportBatchWithRows,
} from './portfolio-import-repository';

type MockPortfolioImportTransaction = {
  $executeRaw?: () => Promise<number>;
  portfolioAccount: {
    findFirst: (input: unknown) => Promise<{ id: string; kind: 'PEA' } | null>;
  };
  portfolioPosition: {
    findFirst: (input: unknown) => Promise<{
      assetType: 'ETF';
      id: string;
      isin: string | null;
      label: string | null;
      symbol: string | null;
    } | null>;
  };
  portfolioTransaction: {
    findMany: (input: unknown) => Promise<[]>;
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
const createPrismaPortfolioTransactionInTransactionMock =
  jest.fn<
    (
      transaction: unknown,
      input: unknown,
    ) => Promise<PortfolioTransactionSummary>
  >();
const createPrismaPortfolioCorporateActionInTransactionMock = jest.fn<
  (transaction: unknown, input: unknown) => Promise<{ id: string }>
>(async () => ({ id: 'corporate-action-1' }));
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
const listPrismaAppliedPortfolioImportRowKeysMock = jest.fn<
  (input: unknown) => Promise<{
    externalIds: Set<string>;
    rowHashes: Set<string>;
  }>
>();
const listPrismaPortfolioTransactionsByAccountIdForProfileMock =
  jest.fn<
    (
      profileId: string,
      accountId: string,
    ) => Promise<PortfolioTransactionSummary[]>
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
jest.mock('../portfolio-corporate-action-repository', () => ({
  createPrismaPortfolioCorporateActionInTransaction:
    createPrismaPortfolioCorporateActionInTransactionMock,
}));
jest.mock('../portfolio-transaction-repository', () => ({
  preparePrismaTransactionImport: jest.fn(async (transaction: unknown) => ({
    account: createAccount(),
    ledger: [],
    append: (input: unknown) =>
      createPrismaPortfolioTransactionInTransactionMock(transaction, input),
    flush: async () => {},
  })),
  listPrismaPortfolioTransactionsByAccountIdForProfile:
    listPrismaPortfolioTransactionsByAccountIdForProfileMock,
  listPrismaPortfolioTransactionsByAccountIdForProfileInTransaction: jest.fn(
    async () => [],
  ),
  listPrismaPortfolioTransactionLedgerByAccountIdForProfileInTransaction:
    jest.fn(async () => []),
}));
jest.mock('./portfolio-import-repository', () => ({
  applyPrismaPortfolioImportBatchTransaction:
    applyPrismaPortfolioImportBatchTransactionMock,
  createPrismaPortfolioImportBatch: createPrismaPortfolioImportBatchMock,
  listPrismaAppliedPortfolioImportRowKeys:
    listPrismaAppliedPortfolioImportRowKeysMock,
}));

describe('portfolio transaction imports', () => {
  it('stages the downloadable deposit example without requiring an existing position', async () => {
    const { importKindCopy } =
      await import('@/app/accounts/[accountId]/_components/portfolio-import-copy');
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([]);
    await expect(
      stagePortfolioTransactionsCsv({
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: importKindCopy[PORTFOLIO_IMPORT_KINDS.transactionsCsv].template,
      }),
    ).resolves.toMatchObject({ rowCount: 1 });
    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            status: 'READY',
            normalizedData: expect.objectContaining({
              amount: '1000.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
            }),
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
    listPrismaAppliedPortfolioImportRowKeysMock.mockResolvedValue({
      externalIds: new Set(),
      rowHashes: new Set(),
    });
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
  });

  it('stages supported transactions and marks unknown positions for resolution', async () => {
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await expect(
      stagePortfolioTransactionsCsv({
        fileName: 'operations.csv',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        text: [
          'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
          '2026-05-12;ACHAT;ETF World;;CW8;2;100,50;;1,00;EUR;Achat mensuel;broker-1',
          '2026-05-13;DIVIDENDE;Inconnue;;;;;10,00;;EUR;Coupon;',
        ].join('\n'),
      }),
    ).resolves.toMatchObject({
      kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv,
      rowCount: 2,
    });
    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            externalId: 'broker-1',
            normalizedData: expect.objectContaining({
              amount: '201.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              positionId: 'position-1',
              quantity: '2',
              unitPrice: undefined,
            }),
            status: 'READY',
          }),
          expect.objectContaining({
            status: 'NEEDS_RESOLUTION',
          }),
        ],
      }),
    );
  });

  it('stages a split with an optional calculated resulting quantity', async () => {
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id;ratio_numerator;ratio_denominator;resulting_quantity;intraday_order',
        '2026-05-12;SPLIT;ETF World;;CW8;;;;;;Split 2 pour 1;split-1;2;1;;',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              importRecordType: 'CORPORATE_ACTION',
              kind: 'SPLIT',
              ratioDenominator: 1,
              ratioNumerator: 2,
              resultingQuantity: null,
            }),
            status: 'READY',
          }),
        ],
      }),
    );
  });

  it('stages a reverse split with a broker-reported quantity and cash in lieu', async () => {
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id;ratio_numerator;ratio_denominator;resulting_quantity;cash_in_lieu_amount;intraday_order',
        '2026-05-12;REVERSE_SPLIT;ETF World;;CW8;;;;;;Regroupement;reverse-1;1;10;3;42,17;',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              cashInLieuAmount: '42.17',
              kind: 'REVERSE_SPLIT',
              resultingQuantity: '3',
            }),
            status: 'READY',
          }),
        ],
      }),
    );
  });

  it('rejects transaction rows dated in the future during staging', async () => {
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '9999-12-31;VERSEMENT;;;;;;15000,00;0;EUR;Versement futur;cash-future',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Ligne invalide : la date de l’opération ne peut pas être dans le futur.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('applies ready transaction rows through the transaction service', async () => {
    const batch = createBatchWithRows([
      {
        id: 'row-ready',
        normalizedData: {
          accountId: 'account-1',
          accountKind: 'PEA',
          amount: null,
          description: 'Achat mensuel',
          executedAt: '2026-05-12',
          externalId: 'broker-1',
          feeAmount: '1.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          positionAssetType: 'ETF',
          positionId: 'position-1',
          profileId: 'profile-1',
          quantity: '2',
          unitPrice: '100.50',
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
      $executeRaw: async () => 0,
      portfolioAccount: {
        findFirst: jest.fn(async () => ({
          id: 'account-1',
          kind: 'PEA' as const,
        })),
      },
      portfolioPosition: {
        findFirst: jest.fn(async () => ({
          assetType: 'ETF' as const,
          id: 'position-1',
          isin: null,
          label: 'ETF World',
          symbol: 'CW8',
        })),
      },
      portfolioTransaction: {
        findMany: jest.fn(async () => [] as []),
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
    createPrismaPortfolioTransactionInTransactionMock.mockResolvedValue(
      createTransaction(),
    );
    const { applyPortfolioTransactionsImportBatch } =
      await import('./portfolio-transaction-imports');

    await expect(
      applyPortfolioTransactionsImportBatch({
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
    expect(
      createPrismaPortfolioTransactionInTransactionMock,
    ).toHaveBeenCalledWith(
      transaction,
      expect.objectContaining({
        amount: '202.00',
        feeAmount: '1.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '2.00000000',
        unitPrice: '100.50000000',
      }),
    );
  });

  it('applies a reverse split with cash in lieu atomically through the corporate-action repository', async () => {
    const batch = createBatchWithRows([
      {
        id: 'row-reverse-split',
        normalizedData: {
          accountId: 'account-1',
          cashInLieuAmount: '42.17',
          description: 'Regroupement 1 pour 10',
          effectiveAt: '2026-05-12',
          externalId: 'reverse-split-1',
          importRecordType: 'CORPORATE_ACTION',
          intradayOrder: 7,
          kind: 'REVERSE_SPLIT',
          positionId: 'position-1',
          profileId: 'profile-1',
          ratioDenominator: 10,
          ratioNumerator: 1,
          resultingQuantity: '3.00000000',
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
      $executeRaw: async () => 0,
      portfolioAccount: {
        findFirst: jest.fn(async () => ({
          id: 'account-1',
          kind: 'PEA' as const,
        })),
      },
      portfolioPosition: {
        findFirst: jest.fn(async () => ({
          assetType: 'ETF' as const,
          id: 'position-1',
          isin: null,
          label: 'ETF World',
          symbol: 'CW8',
        })),
      },
      portfolioTransaction: { findMany: jest.fn(async () => [] as []) },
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
    createPrismaPortfolioCorporateActionInTransactionMock.mockResolvedValue(
      {} as never,
    );
    const { applyPortfolioTransactionsImportBatch } =
      await import('./portfolio-transaction-imports');

    await expect(
      applyPortfolioTransactionsImportBatch({
        batchId: 'batch-1',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({ appliedRows: 1, failedRows: 0, ok: true });
    expect(
      createPrismaPortfolioCorporateActionInTransactionMock,
    ).toHaveBeenCalledWith(
      transaction,
      expect.objectContaining({
        intradayOrder: 7,
        cashInLieuAmount: '42.17',
        kind: 'REVERSE_SPLIT',
        ratioDenominator: 10,
        ratioNumerator: 1,
        resultingQuantity: '3.00000000',
        source: 'IMPORT',
      }),
    );
  });

  it('rejects normalized transaction rows dated in the future during application', async () => {
    const batch = createBatchWithRows([
      {
        id: 'row-future',
        normalizedData: {
          accountId: 'account-1',
          accountKind: 'PEA',
          amount: '15000.00',
          description: 'Versement futur',
          executedAt: '9999-12-31',
          externalId: 'cash-future',
          feeAmount: null,
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          positionAssetType: null,
          positionId: null,
          profileId: 'profile-1',
          quantity: null,
          unitPrice: null,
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
      $executeRaw: async () => 0,
      portfolioAccount: {
        findFirst: jest.fn(async () => ({
          id: 'account-1',
          kind: 'PEA' as const,
        })),
      },
      portfolioPosition: {
        findFirst: jest.fn(async () => null),
      },
      portfolioTransaction: {
        findMany: jest.fn(async () => [] as []),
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
    const { applyPortfolioTransactionsImportBatch } =
      await import('./portfolio-transaction-imports');

    await expect(
      applyPortfolioTransactionsImportBatch({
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
      errorMessage: 'Donnée d’opération normalisée invalide.',
      rowIds: ['row-future'],
      status: 'ERROR',
    });
    expect(
      createPrismaPortfolioTransactionInTransactionMock,
    ).not.toHaveBeenCalled();
  });

  it('blocks transaction rows already applied with the same external id', async () => {
    listPrismaAppliedPortfolioImportRowKeysMock.mockResolvedValueOnce({
      externalIds: new Set(['broker-1']),
      rowHashes: new Set(),
    });
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-05-12;ACHAT;ETF World;;CW8;2;100,50;;1,00;EUR;Achat mensuel;broker-1',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Cette opération a déjà été importée avec le même identifiant externe.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('blocks transaction rows matching an existing account transaction during preview', async () => {
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValueOnce(
      [createTransaction()],
    );
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-05-12;ACHAT;ETF World;;CW8;2;;201,00;1,00;EUR;Achat mensuel;broker-1',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Cette opération correspond déjà à une opération présente sur ce compte.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('explains cash transaction amount columns when the amount is misaligned', async () => {
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-05-12;VERSEMENT;;;;;15000,00;;0;EUR;Versement initial;cash-1',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Ligne invalide : renseignez le montant total dans gross_amount et les frais dans fees. Laissez quantity et unit_price vides pour les opérations sans support.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('explains buy and sell amount columns when quantity or amount is invalid', async () => {
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-05-12;ACHAT;ETF World;;CW8;0;;0,00;1,00;EUR;Quantité invalide;buy-invalid-1',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'Ligne invalide : pour un achat ou une vente, renseignez une quantité positive, le montant total dans gross_amount et les frais dans fees.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('accepts zero fees on cash transaction imports', async () => {
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-05-12;VERSEMENT;;;;;;15000,00;0;EUR;Versement initial;cash-1',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              amount: '15000.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
            }),
            status: 'READY',
          }),
        ],
      }),
    );
  });

  it('rejects a second opening balance for the same position during preview', async () => {
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValueOnce(
      [
        {
          ...createTransaction(),
          id: 'opening-1',
          amount: '1000.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-1',
        },
      ],
    );
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2025-12-31;SOLDE_INITIAL;ETF World;;CW8;;;1000,00;;EUR;Position initiale;',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage: 'Ce support possède déjà une position initiale.',
            status: 'ERROR',
          }),
        ],
      }),
    );
  });

  it('allows an opening balance preview when its date is before existing operations', async () => {
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValueOnce(
      [
        {
          ...createTransaction(),
          id: 'buy-1',
          executedAt: new Date('2026-01-02T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
        },
      ],
    );
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-01-01;SOLDE_INITIAL;ETF World;;CW8;;;1000,00;;EUR;Position initiale;',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            normalizedData: expect.objectContaining({
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            }),
            status: 'READY',
          }),
        ],
      }),
    );
  });

  it('rejects an opening balance preview dated after existing operations', async () => {
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValueOnce(
      [
        {
          ...createTransaction(),
          id: 'buy-1',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
        },
      ],
    );
    const { stagePortfolioTransactionsCsv } =
      await import('./portfolio-transaction-imports');

    await stagePortfolioTransactionsCsv({
      fileName: 'operations.csv',
      portfolioAccountId: 'account-1',
      profileId: 'profile-1',
      text: [
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
        '2026-01-02;SOLDE_INITIAL;ETF World;;CW8;;;1000,00;;EUR;Position initiale;',
      ].join('\n'),
    });

    expect(createPrismaPortfolioImportBatchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [
          expect.objectContaining({
            errorMessage:
              'La position initiale doit être datée avant les autres opérations de ce support.',
            status: 'ERROR',
          }),
        ],
      }),
    );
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

function createPosition(): PortfolioPositionSummary {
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
    isin: null,
    isArchived: false,
    label: 'ETF World',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: 'CW8',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createTransaction(): PortfolioTransactionSummary {
  return {
    amount: '202.00',
    assetIsin: null,
    assetLabel: 'ETF World',
    assetSymbol: 'CW8',
    assetType: 'ETF',
    createdAt: new Date('2026-05-12T00:00:00.000Z'),
    currency: 'EUR',
    description: 'Achat mensuel',
    executedAt: new Date('2026-05-12T00:00:00.000Z'),
    feeAmount: '1.00',
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: 'position-1',
    quantity: '2.00000000',
    transactionGroupId: null,
    unitPrice: '100.50000000',
    updatedAt: new Date('2026-05-12T00:00:00.000Z'),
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
    fileName: 'operations.csv',
    id: 'batch-1',
    kind: PORTFOLIO_IMPORT_KINDS.transactionsCsv,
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
