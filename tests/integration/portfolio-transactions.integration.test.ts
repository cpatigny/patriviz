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
import { createPortfolioTransaction } from '@/lib/portfolio/portfolio-transactions';

import {
  createPortfolioAccountDb,
  createPortfolioTransactionDb,
  disconnectTestDb,
  resetTestAuthState,
  seedUser,
} from '../support/test-auth-db';

describe('portfolio transaction integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('creates and lists transactions for one profile-owned account', async () => {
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
        createPortfolioTransactionDb().createPortfolioTransactionRecord,
        {
          profileId: user.profileId,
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
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500',
        description: 'Virement entrant',
      },
    ]);
  });
});
