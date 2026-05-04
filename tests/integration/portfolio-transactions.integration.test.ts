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
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound,
    });
  });
});
