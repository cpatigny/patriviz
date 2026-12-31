import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';

jest.mock('server-only', () => ({}));

const queryRawMock = jest.fn<(...input: unknown[]) => Promise<unknown[]>>();
const prismaQueryRawMock =
  jest.fn<(...input: unknown[]) => Promise<unknown[]>>();
const portfolioTransactionCountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const portfolioTransactionCreateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioTransactionFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioCorporateActionFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioCorporateActionFindFirstMock = jest.fn(async () => null);
const portfolioTransactionFindFirstMock = jest.fn(async () => null);
const transactionMock = jest.fn<
  (
    callback: (transaction: {
      $queryRaw: typeof queryRawMock;
      portfolioCorporateAction: {
        findFirst: typeof portfolioCorporateActionFindFirstMock;
        findMany: typeof portfolioCorporateActionFindManyMock;
      };
      portfolioTransaction: {
        create: typeof portfolioTransactionCreateMock;
        findFirst: typeof portfolioTransactionFindFirstMock;
        findMany: typeof portfolioTransactionFindManyMock;
      };
    }) => Promise<unknown>,
  ) => Promise<unknown>
>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: transactionMock,
    $queryRaw: prismaQueryRawMock,
    portfolioTransaction: {
      count: portfolioTransactionCountMock,
      findMany: portfolioTransactionFindManyMock,
    },
    portfolioCorporateAction: {
      findMany: portfolioCorporateActionFindManyMock,
    },
  },
}));

describe('portfolio transaction repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    transactionMock.mockImplementation(async (callback) =>
      callback({
        $queryRaw: queryRawMock,
        portfolioCorporateAction: {
          findFirst: portfolioCorporateActionFindFirstMock,
          findMany: portfolioCorporateActionFindManyMock,
        },
        portfolioTransaction: {
          create: portfolioTransactionCreateMock,
          findFirst: portfolioTransactionFindFirstMock,
          findMany: portfolioTransactionFindManyMock,
        },
      }),
    );
    queryRawMock
      .mockResolvedValueOnce([{ id: 'account-1', kind: 'BROKERAGE' }])
      .mockResolvedValueOnce([{ assetType: 'ETF', id: 'position-1' }]);
    portfolioTransactionCountMock.mockResolvedValue(2);
    portfolioTransactionFindManyMock.mockResolvedValue([]);
    portfolioCorporateActionFindManyMock.mockResolvedValue([]);
    portfolioTransactionCreateMock.mockResolvedValue({
      amount: { toString: () => '1026.59' },
      assetIsin: 'LU1681043599',
      assetLabel: 'Amundi MSCI World',
      assetSymbol: 'CW8',
      assetType: 'ETF',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      currency: 'EUR',
      description: null,
      executedAt: new Date('2026-01-02T00:00:00.000Z'),
      feeAmount: { toString: () => '1.99' },
      id: 'transaction-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      portfolioPositionId: 'position-1',
      quantity: { toString: () => '2' },
      transactionGroupId: null,
      unitPrice: { toString: () => '512.3' },
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });

  it('locks the linked position row before creating a transaction', async () => {
    const { createPrismaPortfolioTransaction } =
      await import('./portfolio-transaction-repository');

    await expect(
      createPrismaPortfolioTransaction({
        amount: '1026.59',
        assetIsin: 'LU1681043599',
        assetLabel: 'Amundi MSCI World',
        assetSymbol: 'CW8',
        assetType: 'ETF',
        currency: 'EUR',
        description: null,
        executedAt: new Date('2026-01-02T00:00:00.000Z'),
        feeAmount: '1.99',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioAccountId: 'account-1',
        portfolioPositionId: 'position-1',
        profileId: 'profile-1',
        quantity: '2',
        unitPrice: '512.3',
      }),
    ).resolves.toMatchObject({
      id: 'transaction-1',
      portfolioPositionId: 'position-1',
    });

    const [positionSqlParts, positionId, accountId, profileId] =
      queryRawMock.mock.calls[1] ?? [];
    expect(String(positionSqlParts)).toContain(
      'FOR UPDATE OF "PortfolioPosition"',
    );
    expect(positionId).toBe('position-1');
    expect(accountId).toBe('account-1');
    expect(profileId).toBe('profile-1');
  });

  it('counts transactions only from active profile-owned accounts', async () => {
    const { countPrismaPortfolioTransactionsByProfileId } =
      await import('./portfolio-transaction-repository');

    await expect(
      countPrismaPortfolioTransactionsByProfileId('profile-1'),
    ).resolves.toBe(2);

    expect(portfolioTransactionCountMock).toHaveBeenCalledWith({
      where: {
        portfolioAccount: {
          isArchived: false,
          profileId: 'profile-1',
        },
      },
    });
  });

  it('loads only onboarding-relevant transaction fields and kinds', async () => {
    portfolioTransactionFindManyMock.mockResolvedValueOnce([
      {
        amount: { toString: () => '1024.60' },
        assetType: 'ETF',
        corporateActionId: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        executedAt: new Date('2026-01-02T00:00:00.000Z'),
        id: 'opening-1',
        intradayOrder: 0,
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: 'position-1',
        quantity: { toString: () => '2.00000000' },
      },
    ]);
    const {
      listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfile,
    } = await import('./portfolio-transaction-repository');

    await expect(
      listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfile(
        'profile-1',
        'account-1',
      ),
    ).resolves.toEqual([
      expect.objectContaining({
        amount: '1024.60',
        id: 'opening-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: 'position-1',
        quantity: '2.00000000',
      }),
    ]);

    expect(portfolioTransactionFindManyMock).toHaveBeenCalledWith({
      orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: {
        amount: true,
        assetType: true,
        corporateActionId: true,
        createdAt: true,
        executedAt: true,
        id: true,
        intradayOrder: true,
        kind: true,
        portfolioPositionId: true,
        quantity: true,
      },
      where: {
        kind: {
          in: [
            PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
            PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            PORTFOLIO_TRANSACTION_KINDS.buy,
            PORTFOLIO_TRANSACTION_KINDS.sell,
            PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
            PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          ],
        },
        portfolioAccount: { profileId: 'profile-1' },
        portfolioAccountId: 'account-1',
      },
    });
  });

  it('loads a bounded minimal dashboard period ledger', async () => {
    const from = new Date('2026-01-01T00:00:00.000Z');
    const to = new Date('2026-08-15T12:00:00.000Z');
    portfolioTransactionFindManyMock.mockResolvedValueOnce([
      {
        amount: { toString: () => '125.50' },
        assetType: 'STOCK',
        executedAt: new Date('2026-04-12T00:00:00.000Z'),
        feeAmount: { toString: () => '-1.25' },
        kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
        portfolioAccount: { kind: 'BROKERAGE' },
      },
    ]);
    const { listPrismaPortfolioDashboardPeriodTransactionsByProfileId } =
      await import('./portfolio-transaction-repository');

    await expect(
      listPrismaPortfolioDashboardPeriodTransactionsByProfileId({
        from,
        profileId: 'profile-1',
        to,
      }),
    ).resolves.toEqual([
      {
        accountKind: 'BROKERAGE',
        amount: '125.50',
        assetType: 'STOCK',
        executedAt: new Date('2026-04-12T00:00:00.000Z'),
        feeAmount: '-1.25',
        kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
      },
    ]);

    expect(portfolioTransactionFindManyMock).toHaveBeenCalledWith({
      orderBy: [{ executedAt: 'desc' }],
      select: {
        amount: true,
        assetType: true,
        executedAt: true,
        feeAmount: true,
        kind: true,
        portfolioAccount: {
          select: { kind: true },
        },
      },
      where: {
        executedAt: { gte: from, lte: to },
        portfolioAccount: {
          isArchived: false,
          profileId: 'profile-1',
        },
      },
    });
  });

  it('represents cash in lieu as linked cash proceeds without a holding mutation', async () => {
    portfolioTransactionFindManyMock.mockResolvedValueOnce([
      {
        amount: { toString: () => '370.00' },
        assetIsin: null,
        assetLabel: 'Action Test',
        assetSymbol: 'TEST',
        assetType: 'STOCK',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        currency: 'EUR',
        description: null,
        executedAt: new Date('2026-01-01T00:00:00.000Z'),
        feeAmount: null,
        id: 'buy-1',
        intradayOrder: 4,
        corporateActionId: null,
        kind: 'BUY',
        portfolioPositionId: 'position-1',
        quantity: { toString: () => '37.00000000' },
        transactionGroupId: null,
        unitPrice: { toString: () => '10.00000000' },
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
    portfolioCorporateActionFindManyMock.mockResolvedValueOnce([
      {
        cashInLieuAmount: { toString: () => '7.00' },
        effectiveAt: new Date('2026-02-01T00:00:00.000Z'),
        id: 'action-1',
        intradayOrder: 0,
        portfolioPositionId: 'position-1',
        resultingQuantity: { toString: () => '3.00000000' },
      },
    ]);
    const { listPrismaPortfolioCalculationTransactionsByAccountIdForProfile } =
      await import('./portfolio-transaction-repository');

    const ledger =
      await listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
        'profile-1',
        'account-1',
      );

    expect(portfolioTransactionFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          intradayOrder: true,
          corporateActionId: true,
        }),
      }),
    );
    expect(ledger).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'buy-1',
          intradayOrder: 4,
          corporateActionId: null,
        }),
        expect.objectContaining({
          amount: '7.00',
          corporateActionId: 'action-1',
          kind: 'SELL',
          quantity: null,
        }),
      ]),
    );
  });

  it('credits opening balances in single-balance savings dashboard aggregates', async () => {
    prismaQueryRawMock.mockResolvedValueOnce([
      {
        accountId: 'account-1',
        cashBalance: { toString: () => '500.00' },
        couponsTotal: { toString: () => '0' },
        distributionsTotal: { toString: () => '0' },
        dividendsTotal: { toString: () => '0' },
        feesTotal: { toString: () => '0' },
        incomeTotal: { toString: () => '0' },
        netCashContributions: { toString: () => '0' },
        otherIncomeTotal: { toString: () => '0' },
      },
    ]);
    const { listPrismaPortfolioDashboardTransactionAggregatesByProfileId } =
      await import('./portfolio-transaction-repository');

    await expect(
      listPrismaPortfolioDashboardTransactionAggregatesByProfileId('profile-1'),
    ).resolves.toMatchObject([
      {
        accountId: 'account-1',
        cashBalance: '500.00',
      },
    ]);

    const [sqlParts] = prismaQueryRawMock.mock.calls[0] ?? [];
    expect(String(sqlParts)).toContain(
      "'CASH_DEPOSIT', 'POSITION_OPENING', 'BUY', 'ARBITRAGE_IN', 'DIVIDEND'",
    );
    expect(String(sqlParts)).toContain('action."cashInLieuAmount"');
  });
});
