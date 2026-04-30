import { describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  calculatePortfolioAccountCashBalance,
  createPortfolioTransaction,
  type FindAccessiblePortfolioAccount,
  type FindAccessiblePortfolioPosition,
  type PersistPortfolioTransaction,
} from './portfolio-transactions';

describe('portfolio transaction services', () => {
  it('rejects an invalid transaction kind', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: 'INVALID_KIND',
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
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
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
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue(null);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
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

  it('rejects a linked trade when no position id is provided', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          quantity: '2',
          unitPrice: '512.30',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId,
    });
  });

  it('rejects an inaccessible linked position', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'PEA',
    });
    findAccessiblePortfolioPosition.mockResolvedValue(null);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          executedAt: '2025-12-15',
          positionId: 'position-1',
          amount: '18',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound,
    });
  });

  it('normalizes and persists a valid account transaction', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-1',
      portfolioPositionId: null,
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.50',
      assetIsin: null,
      assetLabel: null,
      assetSymbol: null,
      assetType: null,
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
      feeAmount: null,
      createdAt: new Date('2025-12-06T10:00:00.000Z'),
      quantity: null,
      unitPrice: null,
      updatedAt: new Date('2025-12-06T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'PEA',
    });
    persistPortfolioTransaction.mockResolvedValue(transaction);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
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

    expect(findAccessiblePortfolioPosition).not.toHaveBeenCalled();
    expect(persistPortfolioTransaction).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      portfolioPositionId: null,
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.50',
      assetIsin: null,
      assetLabel: null,
      assetSymbol: null,
      assetType: null,
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
      feeAmount: null,
      quantity: null,
      unitPrice: null,
    });
  });

  it('normalizes and persists a valid buy transaction linked to a position', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-2',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '1026.59',
      assetIsin: 'LU1681043599',
      assetLabel: 'Amundi MSCI World ETF',
      assetSymbol: 'CW8',
      assetType: 'ETF',
      currency: 'EUR',
      description: 'Ordre PEA',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '1.99',
      createdAt: new Date('2025-12-08T10:00:00.000Z'),
      quantity: '2.00000000',
      unitPrice: '512.30000000',
      updatedAt: new Date('2025-12-08T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'PEA',
    });
    findAccessiblePortfolioPosition.mockResolvedValue({
      id: 'position-1',
      assetType: 'ETF',
      isin: 'LU1681043599',
      label: 'Amundi MSCI World ETF',
      symbol: 'CW8',
    });
    persistPortfolioTransaction.mockResolvedValue(transaction);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '2',
          unitPrice: '512.30',
          feeAmount: '1.99',
          description: '  Ordre PEA  ',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      transaction,
    });

    expect(findAccessiblePortfolioPosition).toHaveBeenCalledWith(
      'profile-1',
      'account-1',
      'position-1',
    );
    expect(persistPortfolioTransaction).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '1026.59',
      assetIsin: 'LU1681043599',
      assetLabel: 'Amundi MSCI World ETF',
      assetSymbol: 'CW8',
      assetType: 'ETF',
      currency: 'EUR',
      description: 'Ordre PEA',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '1.99',
      quantity: '2.00000000',
      unitPrice: '512.30000000',
    });
  });

  it('normalizes and persists an assurance-vie buy as an amount-based trade', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-3',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '251.50',
      assetIsin: 'FR001400XYZ1',
      assetLabel: 'Fonds euros Suravenir',
      assetSymbol: null,
      assetType: 'FUND',
      currency: 'EUR',
      description: 'Versement fonds euros',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '1.50',
      createdAt: new Date('2025-12-08T10:00:00.000Z'),
      quantity: null,
      unitPrice: null,
      updatedAt: new Date('2025-12-08T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'LIFE_INSURANCE',
    });
    findAccessiblePortfolioPosition.mockResolvedValue({
      id: 'position-1',
      assetType: 'FUND',
      isin: 'FR001400XYZ1',
      label: 'Fonds euros Suravenir',
      symbol: null,
    });
    persistPortfolioTransaction.mockResolvedValue(transaction);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'LIFE_INSURANCE',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          amount: '250',
          feeAmount: '1.50',
          description: '  Versement fonds euros  ',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      transaction,
    });

    expect(persistPortfolioTransaction).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '251.50',
      assetIsin: 'FR001400XYZ1',
      assetLabel: 'Fonds euros Suravenir',
      assetSymbol: null,
      assetType: 'FUND',
      currency: 'EUR',
      description: 'Versement fonds euros',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '1.50',
      quantity: null,
      unitPrice: null,
    });
  });

  it('derives the account cash balance from mixed operations', () => {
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

  it('rejects a dividend transaction for a crypto account', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'CRYPTO',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          executedAt: '2025-12-15',
          positionId: 'position-1',
          amount: '18',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    });
  });
});
