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
  });
});
