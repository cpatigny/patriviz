import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';
import { PortfolioCalculationRowLimitExceededError } from '../../portfolio-calculation-row-limit';
import type * as PortfolioTaxLotRepositoryModule from './portfolio-tax-lot-repository';

jest.mock('server-only', () => ({}));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(),
    portfolioTaxLot: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));

const { prisma } = jest.requireMock('@/lib/prisma') as {
  prisma: {
    $transaction: jest.MockedFunction<TransactionMock>;
    portfolioTaxLot: {
      findFirst: jest.MockedFunction<FindFirstTaxLotMock>;
      findMany: jest.MockedFunction<FindManyMock>;
    };
  };
};
const {
  createPrismaPortfolioTaxLot,
  createPrismaPortfolioTaxLotInTransaction,
  findPrismaDuplicatePortfolioTaxLotForProfile,
  listPrismaPortfolioTaxLotsByAccountIdForProfile,
  listPrismaPortfolioTaxLotsByProfileId,
  updatePrismaPortfolioTaxLot,
} = jest.requireActual<typeof PortfolioTaxLotRepositoryModule>(
  './portfolio-tax-lot-repository',
);
const prismaMock = prisma as {
  $transaction: jest.MockedFunction<TransactionMock>;
  portfolioTaxLot: {
    findFirst: jest.MockedFunction<FindFirstTaxLotMock>;
    findMany: jest.MockedFunction<FindManyMock>;
  };
};

type FindManyMock = (args: unknown) => Promise<unknown[]>;
type TransactionMock = (
  callback: (client: unknown) => unknown,
) => Promise<unknown>;
type FindFirstMock = (args: unknown) => Promise<{ id: string } | null>;
type FindFirstTaxLotForUpdateMock = (
  args: unknown,
) => Promise<{ id: string; portfolioAccountId: string } | null>;
type FindFirstTaxLotMock = (args: unknown) => Promise<unknown | null>;
type CreateTaxLotMock = (args: unknown) => Promise<unknown>;
type UpdateTaxLotMock = (args: unknown) => Promise<unknown>;

describe('portfolio tax lot repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists owned active account tax lots and maps decimal fields to strings', async () => {
    prismaMock.portfolioTaxLot.findMany.mockResolvedValueOnce([
      createTaxLotRow({
        amount: createDecimal('1000'),
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        metadata: {
          recordedAt: '2026-05-12T00:00:00.000Z',
          source: 'USER_MANUAL_CORRECTION',
        },
      }),
    ]);

    await expect(
      listPrismaPortfolioTaxLotsByAccountIdForProfile({
        accountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject([
      {
        amount: '1000',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        metadata: {
          recordedAt: '2026-05-12T00:00:00.000Z',
          source: 'USER_MANUAL_CORRECTION',
        },
      },
    ]);
    expect(prismaMock.portfolioTaxLot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 5_001,
        where: expect.objectContaining({
          portfolioAccountId: 'account-1',
          portfolioAccount: expect.objectContaining({
            isArchived: false,
            profileId: 'profile-1',
          }),
        }),
      }),
    );
  });

  it('rejects account tax lot histories above the calculation limit', async () => {
    prismaMock.portfolioTaxLot.findMany.mockResolvedValueOnce(
      Array.from({ length: 5_001 }, () =>
        createTaxLotRow({
          amount: createDecimal('1000'),
          kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        }),
      ),
    );

    await expect(
      listPrismaPortfolioTaxLotsByAccountIdForProfile({
        accountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).rejects.toThrow(PortfolioCalculationRowLimitExceededError);
  });

  it('rejects profile tax lot histories above the calculation limit', async () => {
    prismaMock.portfolioTaxLot.findMany.mockResolvedValueOnce(
      Array.from({ length: 20_001 }, () =>
        createTaxLotRow({
          amount: createDecimal('1000'),
          kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        }),
      ),
    );

    await expect(
      listPrismaPortfolioTaxLotsByProfileId('profile-1'),
    ).rejects.toThrow(PortfolioCalculationRowLimitExceededError);
    expect(prismaMock.portfolioTaxLot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 20_001,
      }),
    );
  });

  it('creates a tax lot only after confirming account ownership', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce({ id: 'account-1' }),
      },
      portfolioTaxLot: {
        create: (
          jest.fn() as jest.MockedFunction<CreateTaxLotMock>
        ).mockResolvedValueOnce(
          createTaxLotRow({
            amount: createDecimal('1000'),
            kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
            productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund,
            taxRegime: PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017,
          }),
        ),
      },
    };
    prismaMock.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioTaxLot({
        acquiredAt: new Date('2016-01-02T00:00:00.000Z'),
        amount: '1000.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
        portfolioAccountId: 'account-1',
        productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund,
        profileId: 'profile-1',
        taxRegime: PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017,
      }),
    ).resolves.toMatchObject({
      amount: '1000',
      kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
      productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund,
      taxRegime: PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017,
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
  });

  it('does not create a tax lot when the submitted position is inaccessible', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce({ id: 'account-1' }),
      },
      portfolioPosition: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce(null),
      },
      portfolioTaxLot: {
        create: jest.fn() as jest.MockedFunction<CreateTaxLotMock>,
      },
    };
    prismaMock.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioTaxLot({
        acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
        costBasisAmount: '1000.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        portfolioAccountId: 'account-1',
        portfolioPositionId: 'position-from-another-account',
        profileId: 'profile-1',
        quantity: '10',
      }),
    ).resolves.toBeNull();
    expect(transaction.portfolioPosition.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'position-from-another-account',
          portfolioAccount: expect.objectContaining({
            isArchived: false,
            profileId: 'profile-1',
          }),
          portfolioAccountId: 'account-1',
        }),
      }),
    );
    expect(transaction.portfolioTaxLot.create).not.toHaveBeenCalled();
  });

  it('does not create a tax lot when the submitted source transaction is inaccessible', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce({ id: 'account-1' }),
      },
      portfolioTaxLot: {
        create: jest.fn() as jest.MockedFunction<CreateTaxLotMock>,
      },
      portfolioTransaction: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce(null),
      },
    };
    prismaMock.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioTaxLot({
        acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
        amount: '1000.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.cashContribution,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        sourceTransactionId: 'transaction-from-another-account',
      }),
    ).resolves.toBeNull();
    expect(transaction.portfolioTransaction.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'transaction-from-another-account',
          portfolioAccount: expect.objectContaining({
            isArchived: false,
            profileId: 'profile-1',
          }),
          portfolioAccountId: 'account-1',
        }),
      }),
    );
    expect(transaction.portfolioTaxLot.create).not.toHaveBeenCalled();
  });

  it('creates a transaction-scoped tax lot linked to an owned import row', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce({ id: 'account-1' }),
      },
      portfolioTaxImportRow: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce({ id: 'row-1' }),
      },
      portfolioTaxLot: {
        create: (
          jest.fn() as jest.MockedFunction<CreateTaxLotMock>
        ).mockResolvedValueOnce(
          createTaxLotRow({
            amount: createDecimal('1000'),
            kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
            sourceImportRowId: 'row-1',
          }),
        ),
      },
    };

    await expect(
      createPrismaPortfolioTaxLotInTransaction(transaction as never, {
        acquiredAt: new Date('2026-01-10T00:00:00.000Z'),
        amount: '1000.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        sourceImportRowId: 'row-1',
      }),
    ).resolves.toMatchObject({
      amount: '1000',
      sourceImportRowId: 'row-1',
    });
    expect(transaction.portfolioTaxImportRow.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          batch: {
            portfolioAccountId: 'account-1',
            profileId: 'profile-1',
          },
          id: 'row-1',
        }),
      }),
    );
    expect(transaction.portfolioTaxLot.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sourceImportRowId: 'row-1',
        }),
      }),
    );
  });

  it('does not update a tax lot when the submitted position is inaccessible', async () => {
    const transaction = {
      portfolioPosition: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce(null),
      },
      portfolioTaxLot: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstTaxLotForUpdateMock>
        ).mockResolvedValueOnce({
          id: 'tax-lot-1',
          portfolioAccountId: 'account-1',
        }),
        update: jest.fn() as jest.MockedFunction<UpdateTaxLotMock>,
      },
    };
    prismaMock.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      updatePrismaPortfolioTaxLot({
        acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
        costBasisAmount: '1000.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        portfolioAccountId: 'account-1',
        portfolioPositionId: 'position-from-another-account',
        profileId: 'profile-1',
        quantity: '10',
        taxLotId: 'tax-lot-1',
      }),
    ).resolves.toBeNull();
    expect(transaction.portfolioPosition.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'position-from-another-account',
          portfolioAccountId: 'account-1',
        }),
      }),
    );
    expect(transaction.portfolioTaxLot.update).not.toHaveBeenCalled();
  });

  it('finds a duplicate tax lot within an owned account', async () => {
    prismaMock.portfolioTaxLot.findFirst.mockResolvedValueOnce(
      createTaxLotRow({
        amount: createDecimal('1000'),
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
      }),
    );

    await expect(
      findPrismaDuplicatePortfolioTaxLotForProfile({
        acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
        amount: '1000.00',
        costBasisAmount: '1000.00',
        feeAmount: '12.50',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        portfolioAccountId: 'account-1',
        portfolioPositionId: 'position-1',
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      amount: '1000',
      kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
    });
    expect(prismaMock.portfolioTaxLot.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
          amount: '1000.00',
          costBasisAmount: '1000.00',
          currency: 'EUR',
          feeAmount: '12.50',
          kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
          portfolioAccount: expect.objectContaining({
            isArchived: false,
            profileId: 'profile-1',
          }),
          portfolioAccountId: 'account-1',
          portfolioPositionId: 'position-1',
        }),
      }),
    );
  });

  it('does not create a tax lot when the account is inaccessible', async () => {
    const transaction = {
      portfolioAccount: {
        findFirst: (
          jest.fn() as jest.MockedFunction<FindFirstMock>
        ).mockResolvedValueOnce(null),
      },
      portfolioTaxLot: {
        create: jest.fn() as jest.MockedFunction<CreateTaxLotMock>,
      },
    };
    prismaMock.$transaction.mockImplementationOnce(
      async (callback) => await callback(transaction),
    );

    await expect(
      createPrismaPortfolioTaxLot({
        acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
        amount: '1000.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toBeNull();
    expect(transaction.portfolioTaxLot.create).not.toHaveBeenCalled();
  });
});

function createDecimal(value: string) {
  return {
    toString: () => value,
  };
}

function createTaxLotRow(input: {
  amount: { toString: () => string } | null;
  kind: string;
  metadata?: Record<string, unknown> | null;
  productType?: string | null;
  sourceImportRowId?: string | null;
  taxRegime?: string;
}) {
  return {
    acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
    amount: input.amount,
    availableAt: null,
    costBasisAmount: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    disposedAt: null,
    feeAmount: null,
    id: 'tax-lot-1',
    kind: input.kind,
    metadata: input.metadata ?? null,
    notes: null,
    portfolioAccountId: 'account-1',
    portfolioPositionId: null,
    productType: input.productType ?? null,
    quantity: null,
    socialContributionsPaidAmount: null,
    sourceImportRowId: input.sourceImportRowId ?? null,
    sourceTransactionId: null,
    taxableProductAmount: null,
    taxRegime: input.taxRegime ?? PORTFOLIO_TAX_LOT_REGIMES.unknown,
    unitPrice: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}
