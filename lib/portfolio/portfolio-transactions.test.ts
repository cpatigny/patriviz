import { describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  calculatePortfolioAccountCashBalance,
  createPortfolioTransaction,
  type FindAccessiblePortfolioAccount,
  type PersistPortfolioTransaction,
} from './portfolio-transactions';

describe('portfolio transaction services', () => {
  it('rejects an invalid transaction kind', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountId: 'account-1',
          kind: 'BUY',
          amount: '500',
          executedAt: '2025-12-06',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    });
  });

  it('rejects an invalid amount', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '0',
          executedAt: '2025-12-06',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    });
  });

  it('rejects an inaccessible account', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue(null);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '500',
          executedAt: '2025-12-06',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound,
    });
  });

  it('normalizes and persists a valid account transaction', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.50',
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
      createdAt: new Date('2025-12-06T10:00:00.000Z'),
      updatedAt: new Date('2025-12-06T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue({ id: 'account-1' });
    persistPortfolioTransaction.mockResolvedValue(transaction);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '500,5',
          description: '  Virement entrant  ',
          executedAt: '2025-12-06',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      transaction,
    });

    expect(persistPortfolioTransaction).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.50',
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
    });
  });

  it('derives the account cash balance from mixed movements', () => {
    expect(
      calculatePortfolioAccountCashBalance([
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '500.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '18.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.fee,
          amount: '3.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          amount: '300.00',
        },
      ]),
    ).toBe('215.00');
  });
});
