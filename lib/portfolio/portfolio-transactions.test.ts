import { describe, expect, it, jest } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  PortfolioTransactionPersistenceError,
  calculatePortfolioAccountCashBalance,
  calculatePortfolioIncomeAndFees,
  calculatePortfolioNetCashContributions,
  calculatePortfolioPositionHoldings,
  createPortfolioArbitrage,
  createPortfolioTransaction,
  type FindAccessiblePortfolioAccount,
  type FindAccessiblePortfolioPosition,
  type ListAccessiblePortfolioTransactions,
  type PersistPortfolioArbitrage,
  type PersistPortfolioTransaction,
  type PersistUpdatedPortfolioTransaction,
  updatePortfolioTransaction,
  validatePortfolioTransactionLedgerNeverNegative,
  validatePersistedPositionOpeningIsFirstAndUnique,
  validatePersistedSellDoesNotExceedHolding,
} from './portfolio-transactions';

async function listNoPortfolioTransactions() {
  return [];
}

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
        listNoPortfolioTransactions,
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
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    });
  });

  it('rejects account-level cash movements for single-balance bank savings accounts', async () => {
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
          accountKind: 'LIVRET_A',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '500',
          executedAt: '2025-12-06',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioTransaction).not.toHaveBeenCalled();
  });

  it('rejects an invalid execution date', async () => {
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
          amount: '500',
          executedAt: 'not-a-date',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt,
    });
  });

  it('rejects an impossible execution date', async () => {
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
          amount: '500',
          executedAt: '2026-02-31',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt,
    });
  });

  it('rejects a future execution date', async () => {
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
          amount: '500',
          executedAt: '9999-12-31',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt,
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
        listNoPortfolioTransactions,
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
        listNoPortfolioTransactions,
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
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound,
    });
  });

  it('rejects a fee that would make an amount-based sell non-positive', async () => {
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
          accountKind: 'LIFE_INSURANCE',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          amount: '10',
          feeAmount: '10.01',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    });
  });

  it('rejects a fee above the gross amount for an amount-based buy', async () => {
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
          accountKind: 'LIFE_INSURANCE',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          amount: '10',
          feeAmount: '10.01',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    });
  });

  it('rejects a dividend without a linked position', async () => {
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
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          executedAt: '2025-12-15',
          amount: '18',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId,
    });
  });

  it('rejects position income for a crypto position even when the account allows income kinds', async () => {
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
      assetType: 'CRYPTO',
      isin: null,
      label: 'Bitcoin',
      symbol: 'BTC',
    });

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
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    });

    expect(persistPortfolioTransaction).not.toHaveBeenCalled();
  });

  it('rejects an invalid opening amount for an assurance-vie position', async () => {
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
          accountKind: 'LIFE_INSURANCE',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          amount: '0',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    });
  });

  it('rejects an invalid opening quantity for a crypto position', async () => {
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
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '0',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity,
    });
  });

  it('rejects a PEA opening position without current value', async () => {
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
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '2',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    });
  });

  it('rejects an invalid amount for an amount-based buy', async () => {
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
          accountKind: 'LIFE_INSURANCE',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          amount: '0',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    });
  });

  it('rejects an invalid fee format for an amount-based buy', async () => {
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
          accountKind: 'LIFE_INSURANCE',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          amount: '250',
          feeAmount: '1.999',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    });
  });

  it('rejects an invalid quantity for a crypto trade', async () => {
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
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '0',
          unitPrice: '512.30',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity,
    });
  });

  it('rejects an invalid amount for a crypto trade entered from an order amount', async () => {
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
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '0.5',
          amount: '0',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    });
  });

  it('rejects legacy crypto trades submitted with only a unit price', async () => {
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
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '0.5',
          unitPrice: '512.30',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidUnitPrice,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioTransaction).not.toHaveBeenCalled();
  });

  it('derives a crypto trade unit price from quantity and order amount', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'CRYPTO',
    });
    findAccessiblePortfolioPosition.mockResolvedValue({
      id: 'position-1',
      assetType: 'CRYPTO',
      isin: null,
      label: 'Bitcoin',
      symbol: 'BTC',
    });
    persistPortfolioTransaction.mockImplementation(async (input) =>
      createTransactionSummary(input),
    );

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'CRYPTO',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '0.00469344',
          amount: '375',
          feeAmount: '0.94',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: true,
      transaction: expect.objectContaining({
        amount: '375.94',
        feeAmount: '0.94',
        quantity: '0.00469344',
        unitPrice: '79898.75230108',
      }),
    });

    expect(persistPortfolioTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: '375.94',
        feeAmount: '0.94',
        quantity: '0.00469344',
        unitPrice: '79898.75230108',
      }),
    );
  });

  it('rejects an invalid fee format for a security trade', async () => {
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
          positionId: 'position-1',
          quantity: '2',
          amount: '1024.60',
          feeAmount: '1.999',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    });
  });

  it('rejects an invalid gross amount for a security trade', async () => {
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
          positionId: 'position-1',
          quantity: '2',
          amount: '0',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount,
    });
  });

  it('rejects a sell that would make a security holding negative', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const listAccessiblePortfolioTransactions =
      jest.fn() as jest.MockedFunction<ListAccessiblePortfolioTransactions>;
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
    listAccessiblePortfolioTransactions.mockResolvedValue([
      createTransactionSummary({
        id: 'buy-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '2.00000000',
      }),
    ]);

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '3',
          amount: '1536.90',
        },
        listAccessiblePortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    });
    expect(persistPortfolioTransaction).not.toHaveBeenCalled();
  });

  it('maps a persistence-level sell race rejection to the sell holding error', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const listAccessiblePortfolioTransactions =
      jest.fn() as jest.MockedFunction<ListAccessiblePortfolioTransactions>;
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
    listAccessiblePortfolioTransactions.mockResolvedValue([
      createTransactionSummary({
        id: 'buy-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '5.00000000',
      }),
    ]);
    persistPortfolioTransaction.mockRejectedValue(
      new PortfolioTransactionPersistenceError(
        CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
      ),
    );

    await expect(
      createPortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '3',
          amount: '1536.90',
        },
        listAccessiblePortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    });
  });

  it('validates a normalized persisted sell against the latest ledger state', () => {
    expect(
      validatePersistedSellDoesNotExceedHolding(
        {
          amount: '1536.90',
          assetIsin: 'LU1681043599',
          assetLabel: 'Amundi MSCI World ETF',
          assetSymbol: 'CW8',
          assetType: 'ETF',
          currency: 'EUR',
          description: null,
          executedAt: new Date('2025-12-08T00:00:00.000Z'),
          feeAmount: null,
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioAccountId: 'account-1',
          portfolioPositionId: 'position-1',
          profileId: 'profile-1',
          quantity: '3.00000000',
          unitPrice: '512.30000000',
        },
        'PEA',
        [
          createTransactionSummary({
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '2.00000000',
          }),
        ],
      ),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    });
  });

  it('validates a normalized persisted arbitrage sortant against amount-based holding', () => {
    expect(
      validatePersistedSellDoesNotExceedHolding(
        {
          amount: '1250.00',
          assetIsin: 'FR001400XYZ1',
          assetLabel: 'Fonds euros Suravenir',
          assetSymbol: null,
          assetType: 'FUND',
          currency: 'EUR',
          description: null,
          executedAt: new Date('2025-12-08T00:00:00.000Z'),
          feeAmount: null,
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          portfolioAccountId: 'account-1',
          portfolioPositionId: 'position-1',
          profileId: 'profile-1',
          quantity: null,
          unitPrice: null,
        },
        'LIFE_INSURANCE',
        [
          createTransactionSummary({
            id: 'opening-1',
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            portfolioPositionId: 'position-1',
          }),
        ],
      ),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    });
  });

  it('rejects a second opening balance for the same position', () => {
    expect(
      validatePersistedPositionOpeningIsFirstAndUnique(
        {
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-1',
        },
        [
          createTransactionSummary({
            id: 'opening-1',
            executedAt: new Date('2024-12-31T00:00:00.000Z'),
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            portfolioPositionId: 'position-1',
          }),
        ],
      ),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.duplicatePositionOpening,
    });
  });

  it('rejects an opening balance dated after existing position history', () => {
    expect(
      validatePersistedPositionOpeningIsFirstAndUnique(
        {
          executedAt: new Date('2025-02-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-1',
        },
        [
          createTransactionSummary({
            id: 'buy-1',
            executedAt: new Date('2025-01-01T00:00:00.000Z'),
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '1.00000000',
          }),
        ],
      ),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionOpeningAfterHistory,
    });
  });

  it('allows adding an opening balance dated before existing position history', () => {
    expect(
      validatePersistedPositionOpeningIsFirstAndUnique(
        {
          executedAt: new Date('2024-12-31T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-1',
        },
        [
          createTransactionSummary({
            id: 'buy-1',
            executedAt: new Date('2025-01-01T00:00:00.000Z'),
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '1.00000000',
          }),
        ],
      ),
    ).toEqual({ ok: true });
  });

  it('rejects an arbitrage that is impossible on its submitted date even when current holding is enough', () => {
    expect(
      validatePersistedSellDoesNotExceedHolding(
        {
          amount: '1250.00',
          assetIsin: 'FR001400XYZ1',
          assetLabel: 'Fonds euros Suravenir',
          assetSymbol: null,
          assetType: 'FUND',
          currency: 'EUR',
          description: null,
          executedAt: new Date('2025-02-01T00:00:00.000Z'),
          feeAmount: null,
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          portfolioAccountId: 'account-1',
          portfolioPositionId: 'position-1',
          profileId: 'profile-1',
          quantity: null,
          unitPrice: null,
        },
        'LIFE_INSURANCE',
        [
          createTransactionSummary({
            id: 'opening-1',
            amount: '1000.00',
            executedAt: new Date('2025-01-01T00:00:00.000Z'),
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            portfolioPositionId: 'position-1',
          }),
          createTransactionSummary({
            id: 'opening-2',
            amount: '1000.00',
            executedAt: new Date('2025-03-01T00:00:00.000Z'),
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            portfolioPositionId: 'position-1',
          }),
        ],
      ),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    });
  });

  it('rejects a ledger where editing an old buy would make a later sell negative', () => {
    expect(
      validatePortfolioTransactionLedgerNeverNegative('PEA', [
        createTransactionSummary({
          id: 'buy-1',
          executedAt: new Date('2025-12-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '5.00000000',
        }),
        createTransactionSummary({
          id: 'sell-1',
          executedAt: new Date('2025-12-08T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
          quantity: '8.00000000',
        }),
      ]),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    });
  });

  it('rejects a ledger where deleting a buy leaves a later sell uncovered', () => {
    expect(
      validatePortfolioTransactionLedgerNeverNegative('PEA', [
        createTransactionSummary({
          id: 'sell-1',
          executedAt: new Date('2025-12-08T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
          quantity: '1.00000000',
        }),
      ]),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    });
  });

  it('allows updating a sell when the edited transaction keeps the holding non-negative', async () => {
    const transaction = createTransactionSummary({
      id: 'sell-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.sell,
      portfolioPositionId: 'position-1',
      quantity: '4.00000000',
    });
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const listAccessiblePortfolioTransactions =
      jest.fn() as jest.MockedFunction<ListAccessiblePortfolioTransactions>;
    const persistUpdatedPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistUpdatedPortfolioTransaction>;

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
    listAccessiblePortfolioTransactions.mockResolvedValue([
      createTransactionSummary({
        id: 'buy-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '5.00000000',
      }),
      createTransactionSummary({
        id: 'sell-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        portfolioPositionId: 'position-1',
        quantity: '3.00000000',
      }),
    ]);
    persistUpdatedPortfolioTransaction.mockResolvedValue(transaction);

    await expect(
      updatePortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistUpdatedPortfolioTransaction,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          transactionId: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '4',
          amount: '2049.20',
        },
        listAccessiblePortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: true,
      transaction,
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
        listNoPortfolioTransactions,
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
      profileId: 'profile-1',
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
          amount: '1024.60',
          feeAmount: '1.99',
          description: '  Ordre PEA  ',
        },
        listNoPortfolioTransactions,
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
      profileId: 'profile-1',
      quantity: '2.00000000',
      unitPrice: '512.30000000',
    });
  });

  it('normalizes and persists a PEA opening position with its current value', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-2',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      amount: '1024.60',
      assetIsin: 'LU1681043599',
      assetLabel: 'Amundi MSCI World ETF',
      assetSymbol: 'CW8',
      assetType: 'ETF',
      currency: 'EUR',
      description: 'Position initiale',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: null,
      createdAt: new Date('2025-12-08T10:00:00.000Z'),
      quantity: '2.00000000',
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
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '2',
          amount: '1024.60',
          description: '  Position initiale  ',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: true,
      transaction,
    });

    expect(persistPortfolioTransaction).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      amount: '1024.60',
      assetIsin: 'LU1681043599',
      assetLabel: 'Amundi MSCI World ETF',
      assetSymbol: 'CW8',
      assetType: 'ETF',
      currency: 'EUR',
      description: 'Position initiale',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: null,
      profileId: 'profile-1',
      quantity: '2.00000000',
      unitPrice: null,
    });
  });

  it('rejects a fee above the gross amount for a quantity-based buy', async () => {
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
          amount: '20.00',
          feeAmount: '20.01',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    });
    expect(persistPortfolioTransaction).not.toHaveBeenCalled();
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
        listNoPortfolioTransactions,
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
      profileId: 'profile-1',
      quantity: null,
      unitPrice: null,
    });
  });

  it.each([
    {
      scenario: 'opening',
      transactions: [
        createTransactionSummary({
          id: 'opening-1',
          amount: '1500.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'source-position',
        }),
      ],
    },
    {
      scenario: 'deposit followed by a purchase on the same day',
      transactions: [
        createTransactionSummary({
          id: 'deposit',
          amount: '1500.00',
          intradayOrder: 0,
        }),
        createTransactionSummary({
          id: 'purchase',
          amount: '1500.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'source-position',
          intradayOrder: 1,
        }),
      ],
    },
  ])(
    'creates a paired assurance-vie arbitrage after a $scenario',
    async ({ transactions }) => {
      const sourceTransaction = createTransactionSummary({
        id: 'arbitrage-out-1',
        amount: '1000.00',
        feeAmount: '5.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
        portfolioPositionId: 'source-position',
      });
      const targetTransaction = createTransactionSummary({
        id: 'arbitrage-in-1',
        amount: '995.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
        portfolioPositionId: 'target-position',
      });
      const findAccessiblePortfolioAccount =
        jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
      const findAccessiblePortfolioPosition =
        jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
      const listAccessiblePortfolioTransactions =
        jest.fn() as jest.MockedFunction<ListAccessiblePortfolioTransactions>;
      const persistPortfolioArbitrage =
        jest.fn() as jest.MockedFunction<PersistPortfolioArbitrage>;

      findAccessiblePortfolioAccount.mockResolvedValue({
        id: 'account-1',
        kind: 'LIFE_INSURANCE',
      });
      findAccessiblePortfolioPosition.mockImplementation(
        async (_profileId, _accountId, positionId) =>
          positionId === 'source-position'
            ? {
                id: 'source-position',
                assetType: 'FUND',
                isin: 'FR001400XYZ1',
                label: 'Fonds euros Suravenir',
                symbol: null,
              }
            : {
                id: 'target-position',
                assetType: 'OPCVM',
                isin: 'FR001400XYZ2',
                label: 'OPCVM Monde',
                symbol: null,
              },
      );
      listAccessiblePortfolioTransactions.mockResolvedValue(transactions);
      persistPortfolioArbitrage.mockResolvedValue([
        sourceTransaction,
        targetTransaction,
      ]);

      await expect(
        createPortfolioArbitrage(
          findAccessiblePortfolioAccount,
          findAccessiblePortfolioPosition,
          persistPortfolioArbitrage,
          {
            profileId: 'profile-1',
            accountKind: 'LIFE_INSURANCE',
            accountId: 'account-1',
            sourcePositionId: 'source-position',
            targetPositionId: 'target-position',
            amount: '1000',
            feeAmount: '5',
            executedAt: '2025-12-08',
            description: '  Arbitrage vers UC  ',
          },
          listAccessiblePortfolioTransactions,
        ),
      ).resolves.toEqual({
        ok: true,
        transactions: [sourceTransaction, targetTransaction],
      });

      expect(persistPortfolioArbitrage).toHaveBeenCalledWith({
        source: expect.objectContaining({
          amount: '1000.00',
          description: 'Arbitrage vers UC',
          feeAmount: '5.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          portfolioPositionId: 'source-position',
        }),
        target: expect.objectContaining({
          amount: '995.00',
          description: 'Arbitrage vers UC',
          feeAmount: null,
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
          portfolioPositionId: 'target-position',
        }),
      });
    },
  );

  it('rejects paired arbitrage when fees consume the full source amount', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const listAccessiblePortfolioTransactions =
      jest.fn() as jest.MockedFunction<ListAccessiblePortfolioTransactions>;
    const persistPortfolioArbitrage =
      jest.fn() as jest.MockedFunction<PersistPortfolioArbitrage>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'LIFE_INSURANCE',
    });

    await expect(
      createPortfolioArbitrage(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioArbitrage,
        {
          profileId: 'profile-1',
          accountKind: 'LIFE_INSURANCE',
          accountId: 'account-1',
          sourcePositionId: 'source-position',
          targetPositionId: 'target-position',
          amount: '1000',
          feeAmount: '1000',
          executedAt: '2025-12-08',
        },
        listAccessiblePortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount,
    });
    expect(persistPortfolioArbitrage).not.toHaveBeenCalled();
  });

  it('rejects paired arbitrage when the account wrapper does not support it', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const listAccessiblePortfolioTransactions =
      jest.fn() as jest.MockedFunction<ListAccessiblePortfolioTransactions>;
    const persistPortfolioArbitrage =
      jest.fn() as jest.MockedFunction<PersistPortfolioArbitrage>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'PEA',
    });

    await expect(
      createPortfolioArbitrage(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistPortfolioArbitrage,
        {
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          sourcePositionId: 'source-position',
          targetPositionId: 'target-position',
          amount: '1000',
          executedAt: '2025-12-08',
        },
        listAccessiblePortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    });
    expect(persistPortfolioArbitrage).not.toHaveBeenCalled();
  });

  it('normalizes a PEA fund buy as an amount-based trade from position capabilities', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-4',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '251.50',
      assetIsin: 'FR001400XYZ1',
      assetLabel: 'Fonds daté',
      assetSymbol: null,
      assetType: 'FUND',
      currency: 'EUR',
      description: 'Souscription',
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
      kind: 'PEA',
    });
    findAccessiblePortfolioPosition.mockResolvedValue({
      id: 'position-1',
      assetType: 'FUND',
      isin: 'FR001400XYZ1',
      label: 'Fonds daté',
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
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          amount: '250',
          feeAmount: '1.50',
          description: '  Souscription  ',
        },
        listNoPortfolioTransactions,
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
      assetLabel: 'Fonds daté',
      assetSymbol: null,
      assetType: 'FUND',
      currency: 'EUR',
      description: 'Souscription',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '1.50',
      profileId: 'profile-1',
      quantity: null,
      unitPrice: null,
    });
  });

  it('normalizes a PEA SCPI buy as a part-based trade from position capabilities', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-5',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '4552.50',
      assetIsin: null,
      assetLabel: 'SCPI Corum Origin',
      assetSymbol: null,
      assetType: 'SCPI',
      currency: 'EUR',
      description: 'Souscription SCPI',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '12.50',
      createdAt: new Date('2025-12-08T10:00:00.000Z'),
      quantity: '4.00000000',
      unitPrice: '1135.00000000',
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
      assetType: 'SCPI',
      isin: null,
      label: 'SCPI Corum Origin',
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
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '4',
          amount: '4540',
          feeAmount: '12.50',
          description: '  Souscription SCPI  ',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: true,
      transaction,
    });

    expect(persistPortfolioTransaction).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '4552.50',
      assetIsin: null,
      assetLabel: 'SCPI Corum Origin',
      assetSymbol: null,
      assetType: 'SCPI',
      currency: 'EUR',
      description: 'Souscription SCPI',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '12.50',
      profileId: 'profile-1',
      quantity: '4.00000000',
      unitPrice: '1135.00000000',
    });
  });

  it('normalizes and persists an updated transaction in place', async () => {
    const transaction: PortfolioTransactionSummary = {
      id: 'transaction-1',
      portfolioPositionId: null,
      kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
      amount: '200.00',
      assetIsin: null,
      assetLabel: null,
      assetSymbol: null,
      assetType: null,
      currency: 'EUR',
      description: 'Retrait',
      executedAt: new Date('2025-12-07T00:00:00.000Z'),
      feeAmount: null,
      createdAt: new Date('2025-12-06T10:00:00.000Z'),
      quantity: null,
      unitPrice: null,
      updatedAt: new Date('2025-12-07T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistUpdatedPortfolioTransaction =
      jest.fn() as jest.MockedFunction<PersistUpdatedPortfolioTransaction>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-1',
      kind: 'PEA',
    });
    persistUpdatedPortfolioTransaction.mockResolvedValue(transaction);

    await expect(
      updatePortfolioTransaction(
        findAccessiblePortfolioAccount,
        findAccessiblePortfolioPosition,
        persistUpdatedPortfolioTransaction,
        {
          transactionId: 'transaction-1',
          profileId: 'profile-1',
          accountKind: 'PEA',
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          amount: '200',
          description: '  Retrait  ',
          executedAt: '2025-12-07',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: true,
      transaction,
    });

    expect(persistUpdatedPortfolioTransaction).toHaveBeenCalledWith(
      'transaction-1',
      expect.objectContaining({
        amount: '200.00',
        description: 'Retrait',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
      }),
    );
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

  it('derives single-balance account cash from balance movements', () => {
    expect(
      calculatePortfolioAccountCashBalance('LIVRET_A', [
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          amount: '1000.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          amount: '500.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '10.00',
        },
      ]),
    ).toBe('510.00');
  });

  it('counts opening balances as cash for single-balance savings accounts', () => {
    expect(
      calculatePortfolioAccountCashBalance(PORTFOLIO_ACCOUNT_KINDS.livretA, [
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          amount: '1175.43',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          amount: '675.43',
        },
      ]),
    ).toBe('500.00');
  });

  it('keeps opening positions neutral when deriving investment account cash', () => {
    expect(
      calculatePortfolioAccountCashBalance(PORTFOLIO_ACCOUNT_KINDS.pea, [
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          amount: '1000.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '500.00',
        },
      ]),
    ).toBe('500.00');

    expect(
      calculatePortfolioAccountCashBalance(PORTFOLIO_ACCOUNT_KINDS.brokerage, [
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          amount: '1000.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '500.00',
        },
      ]),
    ).toBe('500.00');
  });

  it('derives net cash contributions from deposits and withdrawals only', () => {
    expect(
      calculatePortfolioNetCashContributions([
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '1500.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          amount: '400.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '18.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          amount: '250.00',
        },
      ]),
    ).toBe('1250.00');
  });

  it('derives single-balance net contributions from deposits and withdrawals', () => {
    expect(
      calculatePortfolioNetCashContributions('LIVRET_A', [
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          amount: '1000.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          amount: '500.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '10.00',
        },
      ]),
    ).toBe('500.00');
  });

  it('allows net cash contributions to be negative after withdrawals', () => {
    expect(
      calculatePortfolioNetCashContributions([
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          amount: '300.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.fee,
          amount: '10.00',
        },
      ]),
    ).toBe('-300.00');
  });

  it('derives typed position income and fees from account history', () => {
    expect(
      calculatePortfolioIncomeAndFees([
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '1500.00',
          assetType: null,
          feeAmount: null,
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '42.50',
          assetType: 'ETF',
          feeAmount: null,
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '30.00',
          assetType: 'BOND',
          feeAmount: null,
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '25.00',
          assetType: 'SCPI',
          feeAmount: null,
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          amount: '12.00',
          assetType: null,
          feeAmount: null,
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          amount: '401.20',
          assetType: 'ETF',
          feeAmount: '1.20',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          amount: '250.00',
          assetType: 'ETF',
          feeAmount: '2.00',
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.fee,
          amount: '5.00',
          assetType: null,
          feeAmount: null,
        },
      ]),
    ).toEqual({
      couponsTotal: '30.00',
      distributionsTotal: '25.00',
      dividendsTotal: '42.50',
      feesTotal: '8.20',
      incomeTotal: '109.50',
      otherIncomeTotal: '12.00',
    });
  });

  it('returns zero income and fees when no matching history exists', () => {
    expect(
      calculatePortfolioIncomeAndFees([
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          amount: '1500.00',
          assetType: null,
          feeAmount: null,
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          amount: '100.00',
          assetType: null,
          feeAmount: null,
        },
      ]),
    ).toEqual({
      couponsTotal: '0.00',
      distributionsTotal: '0.00',
      dividendsTotal: '0.00',
      feesTotal: '0.00',
      incomeTotal: '0.00',
      otherIncomeTotal: '0.00',
    });
  });

  it('derives security holdings from opening, buy, and sell transactions', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      {
        id: 'tx-1',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        amount: '0.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
        quantity: '10.00000000',
        unitPrice: null,
        updatedAt: new Date('2025-01-01T00:00:00.000Z'),
      },
      {
        id: 'tx-2',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '100.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-02T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-02T00:00:00.000Z'),
        quantity: '2.00000000',
        unitPrice: '50.00000000',
        updatedAt: new Date('2025-01-02T00:00:00.000Z'),
      },
      {
        id: 'tx-3',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        amount: '50.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-03T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-03T00:00:00.000Z'),
        quantity: '1.00000000',
        unitPrice: '50.00000000',
        updatedAt: new Date('2025-01-03T00:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, transactions),
    ).toEqual([
      expect.objectContaining({
        id: 'position-1',
        hasHoldingHistory: true,
        hasLinkedHistory: true,
        holdingMetric: 'QUANTITY',
        holdingValue: '11.00000000',
      }),
    ]);
  });

  it('derives assurance-vie holdings from amount-based transactions', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'FUND',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'FR001400XYZ1',
        label: 'Fonds euros Suravenir',
        symbol: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      {
        id: 'tx-1',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        amount: '1000.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2025-01-01T00:00:00.000Z'),
      },
      {
        id: 'tx-2',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '250.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-02T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-02T00:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2025-01-02T00:00:00.000Z'),
      },
      {
        id: 'tx-3',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        amount: '100.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-03T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-03T00:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2025-01-03T00:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings(
        'LIFE_INSURANCE',
        positions,
        transactions,
      ),
    ).toEqual([
      expect.objectContaining({
        id: 'position-1',
        hasHoldingHistory: true,
        hasLinkedHistory: true,
        holdingMetric: 'AMOUNT',
        holdingValue: '1150.00',
      }),
    ]);
  });

  it('derives assurance-vie holdings from arbitrage in and out movements', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'source-position',
        assetType: 'FUND',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'FR001400XYZ1',
        label: 'Fonds euros Suravenir',
        symbol: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
      {
        id: 'target-position',
        assetType: 'FUND',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'FR001400XYZ2',
        label: 'UC Monde',
        symbol: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransactionSummary({
        id: 'opening-1',
        amount: '2000.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: 'source-position',
      }),
      createTransactionSummary({
        id: 'out-1',
        amount: '700.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
        portfolioPositionId: 'source-position',
      }),
      createTransactionSummary({
        id: 'in-1',
        amount: '700.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
        portfolioPositionId: 'target-position',
      }),
    ];

    expect(
      calculatePortfolioPositionHoldings(
        'LIFE_INSURANCE',
        positions,
        transactions,
      ),
    ).toEqual([
      expect.objectContaining({
        id: 'source-position',
        hasHoldingHistory: true,
        hasLinkedHistory: true,
        holdingMetric: 'AMOUNT',
        holdingValue: '1300.00',
      }),
      expect.objectContaining({
        id: 'target-position',
        hasHoldingHistory: true,
        hasLinkedHistory: true,
        holdingMetric: 'AMOUNT',
        holdingValue: '700.00',
      }),
    ]);
  });

  it('derives amount-based holdings for fund positions inside a PEA', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'FUND',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'FR001400XYZ1',
        label: 'Fonds daté',
        symbol: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      {
        id: 'tx-1',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '500.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2025-01-01T00:00:00.000Z'),
      },
      {
        id: 'tx-2',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        amount: '125.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-02T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-02T00:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2025-01-02T00:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, transactions),
    ).toEqual([
      expect.objectContaining({
        id: 'position-1',
        hasHoldingHistory: true,
        hasLinkedHistory: true,
        holdingMetric: 'AMOUNT',
        holdingValue: '375.00',
      }),
    ]);
  });

  it('derives part-based holdings for SCPI positions inside a PEA', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'SCPI',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: null,
        label: 'SCPI Corum Origin',
        symbol: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      {
        id: 'tx-1',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '4540.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
        quantity: '4.00000000',
        unitPrice: '1135.00000000',
        updatedAt: new Date('2025-01-01T00:00:00.000Z'),
      },
      {
        id: 'tx-2',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        amount: '1021.50',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-02T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-02T00:00:00.000Z'),
        quantity: '1.00000000',
        unitPrice: '1021.50000000',
        updatedAt: new Date('2025-01-02T00:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, transactions),
    ).toEqual([
      expect.objectContaining({
        id: 'position-1',
        hasHoldingHistory: true,
        hasLinkedHistory: true,
        holdingMetric: 'QUANTITY',
        holdingValue: '3.00000000',
      }),
    ]);
  });

  it('keeps positions with no matching holding transactions at zero', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      {
        id: 'tx-1',
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2025-01-01T00:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, transactions),
    ).toEqual([
      expect.objectContaining({
        id: 'position-1',
        hasHoldingHistory: false,
        hasLinkedHistory: false,
        holdingMetric: 'QUANTITY',
        holdingValue: '0.00000000',
      }),
    ]);
  });

  it('marks a position as having linked history when it only has valuations', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings(
        'PEA',
        positions,
        [],
        [
          {
            portfolioPositionId: 'position-1',
            valuedAt: new Date('2026-01-31T00:00:00.000Z'),
          },
        ],
      ),
    ).toEqual([
      expect.objectContaining({
        id: 'position-1',
        hasHoldingHistory: false,
        hasLinkedHistory: true,
        holdingMetric: 'QUANTITY',
        holdingValue: '0.00000000',
      }),
    ]);
  });

  it('flags valuations recorded before the first known holding transaction', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransactionSummary({
        executedAt: new Date('2026-06-09T00:00:00.000Z'),
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '1.00000000',
      }),
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, transactions, [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-06-06T00:00:00.000Z'),
        },
      ]),
    ).toEqual([
      expect.objectContaining({
        hasHoldingHistory: true,
        valuationBeforeFirstHoldingTransaction: true,
      }),
    ]);
  });

  it('flags holding changes recorded after the latest valuation', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransactionSummary({
        executedAt: new Date('2026-06-01T00:00:00.000Z'),
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '1.00000000',
      }),
      createTransactionSummary({
        executedAt: new Date('2026-06-10T00:00:00.000Z'),
        id: 'tx-after-valuation',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '1.00000000',
      }),
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, transactions, [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-06-05T00:00:00.000Z'),
        },
      ]),
    ).toEqual([
      expect.objectContaining({
        hasHoldingHistory: true,
        holdingChangeAfterLatestValuation: true,
      }),
    ]);
  });

  it('does not flag holdings when the latest valuation is after the latest holding change', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransactionSummary({
        executedAt: new Date('2026-06-01T00:00:00.000Z'),
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '1.00000000',
      }),
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, transactions, [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-06-05T00:00:00.000Z'),
        },
      ]),
    ).toEqual([
      expect.objectContaining({
        hasHoldingHistory: true,
        holdingChangeAfterLatestValuation: false,
      }),
    ]);
  });

  it('does not flag holdings without a valuation to compare against', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings('PEA', positions, [
        createTransactionSummary({
          executedAt: new Date('2026-06-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '1.00000000',
        }),
      ]),
    ).toEqual([
      expect.objectContaining({
        hasHoldingHistory: true,
        holdingChangeAfterLatestValuation: false,
      }),
    ]);
  });

  it('does not flag onboarding valuations without a known holding transaction', () => {
    const positions: PortfolioPositionSummary[] = [
      {
        id: 'position-1',
        assetType: 'ETF',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        isin: 'LU1681043599',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ];

    expect(
      calculatePortfolioPositionHoldings(
        'PEA',
        positions,
        [],
        [
          {
            portfolioPositionId: 'position-1',
            valuedAt: new Date('2026-06-06T00:00:00.000Z'),
          },
        ],
      ),
    ).toEqual([
      expect.objectContaining({
        hasHoldingHistory: false,
        valuationBeforeFirstHoldingTransaction: false,
      }),
    ]);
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
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidKind,
    });
  });
});

function createTransactionSummary(
  overrides: Partial<PortfolioTransactionSummary>,
): PortfolioTransactionSummary {
  return {
    id: 'transaction-1',
    portfolioPositionId: null,
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    amount: '0.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    currency: 'EUR',
    description: null,
    executedAt: new Date('2025-12-08T00:00:00.000Z'),
    feeAmount: null,
    createdAt: new Date('2025-12-08T10:00:00.000Z'),
    quantity: null,
    unitPrice: null,
    updatedAt: new Date('2025-12-08T10:00:00.000Z'),
    ...overrides,
  };
}
