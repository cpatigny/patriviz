/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import { createPortfolioAccount } from '@/lib/portfolio/portfolio-accounts';
import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  createPortfolioArbitrage,
  createPortfolioTransaction,
} from '@/lib/portfolio/portfolio-transactions';

import {
  createPortfolioAccountDb,
  createPortfolioPositionDb,
  createPortfolioTransactionDb,
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedUser,
} from '../support/test-auth-db';

async function listNoPortfolioTransactions() {
  return [];
}

describe('portfolio transaction integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('creates and lists account-level transactions for one profile-owned account', async () => {
    const user = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const createdAccount = await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: user.profileId,
        name: 'PEA principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        institution: 'Boursobank',
        openedAt: '2021-04-12',
      },
    );

    if (!createdAccount.ok) {
      throw new Error(
        'Failed to seed account for transaction integration test',
      );
    }

    await expect(
      createPortfolioTransaction(
        createPortfolioTransactionDb().findAccessiblePortfolioAccount,
        createPortfolioTransactionDb().findAccessiblePortfolioPosition,
        createPortfolioTransactionDb().createPortfolioTransactionRecord,
        {
          profileId: user.profileId,
          accountKind: createdAccount.account.kind,
          accountId: createdAccount.account.id,
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          executedAt: '2025-12-06',
          amount: '500',
          description: 'Virement entrant',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toMatchObject({
      ok: true,
      transaction: {
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500',
        description: 'Virement entrant',
        currency: 'EUR',
      },
    });

    await expect(
      createPortfolioTransactionDb().listPortfolioTransactionsByAccountId(
        createdAccount.account.id,
      ),
    ).resolves.toMatchObject([
      {
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500',
        description: 'Virement entrant',
      },
    ]);
  });

  it('rejects negative transaction amounts at the database boundary', async () => {
    const user = await seedUser({
      email: 'negative-transaction@example.com',
      name: 'Negative Transaction',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'Compte protégé',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });

    await expect(
      createPortfolioTransactionDb().createPortfolioTransactionRecord({
        amount: '-1.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: null,
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        portfolioAccountId: account.id,
        portfolioPositionId: null,
        quantity: null,
        unitPrice: null,
      }),
    ).rejects.toThrow();
  });

  it('creates and lists buy transactions linked to an existing position', async () => {
    const user = await seedUser({
      email: 'owner2@example.com',
      name: 'Owner 2',
    });
    const createdAccount = await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: user.profileId,
        name: 'CTO principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        institution: 'Boursobank',
        openedAt: '2021-04-12',
      },
    );

    if (!createdAccount.ok) {
      throw new Error(
        'Failed to seed account for transaction integration test',
      );
    }

    const position =
      await createPortfolioPositionDb().createPortfolioPositionRecord({
        portfolioAccountId: createdAccount.account.id,
        assetType: 'ETF',
        label: 'Amundi MSCI World ETF',
        symbol: 'CW8',
        isin: 'LU1681043599',
      });

    await expect(
      createPortfolioTransaction(
        createPortfolioTransactionDb().findAccessiblePortfolioAccount,
        createPortfolioTransactionDb().findAccessiblePortfolioPosition,
        createPortfolioTransactionDb().createPortfolioTransactionRecord,
        {
          profileId: user.profileId,
          accountKind: createdAccount.account.kind,
          accountId: createdAccount.account.id,
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: position.id,
          quantity: '2',
          unitPrice: '512.30',
          feeAmount: '1.99',
          description: 'Ordre CTO',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toMatchObject({
      ok: true,
      transaction: {
        portfolioPositionId: position.id,
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '1026.59',
        assetType: 'ETF',
        assetLabel: 'Amundi MSCI World ETF',
        assetSymbol: 'CW8',
        assetIsin: 'LU1681043599',
        quantity: '2',
        unitPrice: '512.3',
        feeAmount: '1.99',
        description: 'Ordre CTO',
      },
    });

    await expect(
      createPortfolioTransactionDb().listPortfolioTransactionsByAccountId(
        createdAccount.account.id,
      ),
    ).resolves.toMatchObject([
      {
        portfolioPositionId: position.id,
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '1026.59',
        assetType: 'ETF',
        assetLabel: 'Amundi MSCI World ETF',
        assetSymbol: 'CW8',
        assetIsin: 'LU1681043599',
      },
    ]);
  });

  it('rejects buy transactions linked to an archived position', async () => {
    const user = await seedUser({
      email: 'archived-position-transaction@example.com',
      name: 'Archived Position Transaction',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'CTO archive',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      assetType: 'ETF',
      label: 'Archived ETF',
      isArchived: true,
    });

    await expect(
      createPortfolioTransaction(
        createPortfolioTransactionDb().findAccessiblePortfolioAccount,
        createPortfolioTransactionDb().findAccessiblePortfolioPosition,
        createPortfolioTransactionDb().createPortfolioTransactionRecord,
        {
          profileId: user.profileId,
          accountKind: account.kind,
          accountId: account.id,
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: position.id,
          quantity: '1',
          unitPrice: '100',
          feeAmount: '0',
        },
        listNoPortfolioTransactions,
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound,
    });
  });

  it('creates a paired arbitrage atomically for an assurance-vie account', async () => {
    const user = await seedUser({
      email: 'paired-arbitrage@example.com',
      name: 'Paired Arbitrage',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'Assurance-vie arbitrage',
      kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    });
    const sourcePosition = await seedPortfolioPosition({
      accountId: account.id,
      assetType: 'FUND',
      label: 'Fonds euros Suravenir',
      isin: 'FR001400XYZ1',
    });
    const targetPosition = await seedPortfolioPosition({
      accountId: account.id,
      assetType: 'OPCVM',
      label: 'OPCVM Monde',
      isin: 'FR001400XYZ2',
    });
    const transactionDb = createPortfolioTransactionDb();
    const listTransactions = (_profileId: string, accountId: string) =>
      transactionDb.listPortfolioTransactionsByAccountId(accountId);

    await createPortfolioTransaction(
      transactionDb.findAccessiblePortfolioAccount,
      transactionDb.findAccessiblePortfolioPosition,
      transactionDb.createPortfolioTransactionRecord,
      {
        profileId: user.profileId,
        accountKind: account.kind,
        accountId: account.id,
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        executedAt: '2026-05-01',
        positionId: sourcePosition.id,
        amount: '1500',
      },
      listTransactions,
    );

    await expect(
      createPortfolioArbitrage(
        transactionDb.findAccessiblePortfolioAccount,
        transactionDb.findAccessiblePortfolioPosition,
        transactionDb.createPortfolioArbitrageRecord,
        {
          profileId: user.profileId,
          accountKind: account.kind,
          accountId: account.id,
          sourcePositionId: sourcePosition.id,
          targetPositionId: targetPosition.id,
          amount: '1000',
          feeAmount: '5',
          executedAt: '2026-05-02',
          description: 'Arbitrage vers UC',
        },
        listTransactions,
      ),
    ).resolves.toMatchObject({
      ok: true,
      transactions: [
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          amount: '1000',
          feeAmount: '5',
          portfolioPositionId: sourcePosition.id,
        },
        {
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
          amount: '995',
          feeAmount: null,
          portfolioPositionId: targetPosition.id,
        },
      ],
    });

    await expect(
      transactionDb.listPortfolioTransactionsByAccountId(account.id),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          amount: '1000',
        }),
        expect.objectContaining({
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
          amount: '995',
        }),
      ]),
    );
  });

  it('serializes concurrent sells so one succeeds and one is rejected', async () => {
    const user = await seedUser({
      email: 'concurrent-sells@example.com',
      name: 'Concurrent Sells',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'PEA concurrence',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      assetType: 'ETF',
      label: 'Amundi MSCI World ETF',
      symbol: 'CW8',
      isin: 'LU1681043599',
    });

    const transactionDb = createPortfolioTransactionDb();
    const listTransactions = (_profileId: string, accountId: string) =>
      transactionDb.listPortfolioTransactionsByAccountId(accountId);

    await createPortfolioTransaction(
      transactionDb.findAccessiblePortfolioAccount,
      transactionDb.findAccessiblePortfolioPosition,
      transactionDb.createPortfolioTransactionRecord,
      {
        profileId: user.profileId,
        accountKind: account.kind,
        accountId: account.id,
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        executedAt: '2026-05-01',
        positionId: position.id,
        quantity: '10',
        unitPrice: '100',
      },
      listTransactions,
    );

    const sellInput = {
      profileId: user.profileId,
      accountKind: account.kind,
      accountId: account.id,
      kind: PORTFOLIO_TRANSACTION_KINDS.sell,
      executedAt: '2026-05-02',
      positionId: position.id,
      quantity: '7',
      unitPrice: '100',
    };
    const results = await Promise.all([
      createPortfolioTransaction(
        transactionDb.findAccessiblePortfolioAccount,
        transactionDb.findAccessiblePortfolioPosition,
        transactionDb.createPortfolioTransactionRecord,
        sellInput,
        listTransactions,
      ),
      createPortfolioTransaction(
        transactionDb.findAccessiblePortfolioAccount,
        transactionDb.findAccessiblePortfolioPosition,
        transactionDb.createPortfolioTransactionRecord,
        sellInput,
        listTransactions,
      ),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual([
      {
        ok: false,
        code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
      },
    ]);

    await expect(
      transactionDb.listPortfolioTransactionsByAccountId(account.id),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          quantity: '10',
        }),
        expect.objectContaining({
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          quantity: '7',
        }),
      ]),
    );
  });
});
