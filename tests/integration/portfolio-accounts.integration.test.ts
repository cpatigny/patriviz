/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  archivePortfolioAccount,
  createPortfolioAccount,
  deletePortfolioAccount,
  updatePortfolioAccount,
} from '@/lib/portfolio/portfolio-accounts';

import {
  countPortfolioPositionsForAccount,
  createPortfolioAccountDb,
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedUser,
} from '../support/test-auth-db';

describe('portfolio account integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('creates a normalized portfolio account for a profile', async () => {
    const user = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });

    await expect(
      createPortfolioAccount(
        createPortfolioAccountDb().createPortfolioAccountRecord,
        {
          profileId: user.profileId,
          name: '  PEA principal  ',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          institution: '  Boursobank  ',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      account: {
        name: 'PEA principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        institution: 'Boursobank',
        currency: 'EUR',
      },
    });
  });

  it('updates one active portfolio account for a profile', async () => {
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
      throw new Error('Failed to seed account for update integration test');
    }

    await expect(
      updatePortfolioAccount(
        createPortfolioAccountDb().findAccessiblePortfolioAccount,
        createPortfolioAccountDb().countPortfolioAccountLinkedData,
        createPortfolioAccountDb()
          .findEarliestPortfolioAccountHistoricalDataDate,
        createPortfolioAccountDb().updatePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          name: '  PEA long terme  ',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          institution: '  Fortuneo  ',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      account: {
        name: 'PEA long terme',
        institution: 'Fortuneo',
      },
    });
  });

  it('rejects changing account kind once a position exists', async () => {
    const user = await seedUser({
      email: 'locked-kind@example.com',
      name: 'Locked Kind',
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
      throw new Error('Failed to seed account for kind lock integration test');
    }

    await seedPortfolioPosition({
      accountId: createdAccount.account.id,
      label: 'CW8',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      isin: 'LU1681043599',
      symbol: 'CW8',
    });

    await expect(
      updatePortfolioAccount(
        createPortfolioAccountDb().findAccessiblePortfolioAccount,
        createPortfolioAccountDb().countPortfolioAccountLinkedData,
        createPortfolioAccountDb()
          .findEarliestPortfolioAccountHistoricalDataDate,
        createPortfolioAccountDb().updatePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          name: 'PEA principal',
          kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
          institution: 'Boursobank',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'KIND_LOCKED',
    });
  });

  it('rejects moving the opening date after an existing operation', async () => {
    const user = await seedUser({
      email: 'operation-before-opening@example.com',
      name: 'Operation Before Opening',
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
      throw new Error('Failed to seed account for operation-date test');
    }

    await seedPortfolioTransaction({
      accountId: createdAccount.account.id,
      amount: '500.00',
      currency: 'EUR',
      executedAt: new Date('2021-06-15T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    });

    await expect(
      updatePortfolioAccount(
        createPortfolioAccountDb().findAccessiblePortfolioAccount,
        createPortfolioAccountDb().countPortfolioAccountLinkedData,
        createPortfolioAccountDb()
          .findEarliestPortfolioAccountHistoricalDataDate,
        createPortfolioAccountDb().updatePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          name: 'PEA principal',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          institution: 'Boursobank',
          openedAt: '2021-07-01',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'OPENED_AT_AFTER_HISTORICAL_DATA',
    });
  });

  it('rejects moving the opening date after an existing valuation', async () => {
    const user = await seedUser({
      email: 'valuation-before-opening@example.com',
      name: 'Valuation Before Opening',
    });
    const createdAccount = await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: user.profileId,
        name: 'CTO principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        institution: 'Interactive Brokers',
        openedAt: '2021-04-12',
      },
    );

    if (!createdAccount.ok) {
      throw new Error('Failed to seed account for valuation-date test');
    }

    const position = await seedPortfolioPosition({
      accountId: createdAccount.account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
    });
    await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: new Date('2021-06-15T00:00:00.000Z'),
      value: '1200.00',
    });

    await expect(
      updatePortfolioAccount(
        createPortfolioAccountDb().findAccessiblePortfolioAccount,
        createPortfolioAccountDb().countPortfolioAccountLinkedData,
        createPortfolioAccountDb()
          .findEarliestPortfolioAccountHistoricalDataDate,
        createPortfolioAccountDb().updatePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          name: 'CTO principal',
          kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
          institution: 'Interactive Brokers',
          openedAt: '2021-07-01',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'OPENED_AT_AFTER_HISTORICAL_DATA',
    });
  });

  it('deletes an archived single-balance account with only its required balance position', async () => {
    const user = await seedUser({
      email: 'single-balance-delete@example.com',
      name: 'Single Balance Delete',
    });
    const createdAccount = await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: user.profileId,
        name: 'LDDS',
        kind: PORTFOLIO_ACCOUNT_KINDS.ldds,
        institution: 'Boursobank',
        openedAt: '2021-04-12',
      },
    );

    if (!createdAccount.ok) {
      throw new Error('Failed to seed single-balance account');
    }

    await seedPortfolioPosition({
      accountId: createdAccount.account.id,
      label: 'Solde LDDS',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
    });
    await archivePortfolioAccount(
      createPortfolioAccountDb().findAccessiblePortfolioAccount,
      createPortfolioAccountDb().archivePortfolioAccountRecord,
      {
        profileId: user.profileId,
        accountId: createdAccount.account.id,
      },
    );

    await expect(
      deletePortfolioAccount(
        createPortfolioAccountDb().findDeletablePortfolioAccount,
        createPortfolioAccountDb().countPortfolioAccountDeletionBlockingData,
        createPortfolioAccountDb().deletePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          confirmationName: 'LDDS',
        },
      ),
    ).resolves.toEqual({ ok: true });
    await expect(
      countPortfolioPositionsForAccount(createdAccount.account.id),
    ).resolves.toBe(0);
  });

  it('rejects deleting an archived multi-position account that still has one position', async () => {
    const user = await seedUser({
      email: 'multi-position-delete@example.com',
      name: 'Multi Position Delete',
    });
    const createdAccount = await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: user.profileId,
        name: 'CTO',
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        institution: 'Boursobank',
        openedAt: '2021-04-12',
      },
    );

    if (!createdAccount.ok) {
      throw new Error('Failed to seed multi-position account');
    }

    await seedPortfolioPosition({
      accountId: createdAccount.account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
    });
    await archivePortfolioAccount(
      createPortfolioAccountDb().findAccessiblePortfolioAccount,
      createPortfolioAccountDb().archivePortfolioAccountRecord,
      {
        profileId: user.profileId,
        accountId: createdAccount.account.id,
      },
    );

    await expect(
      deletePortfolioAccount(
        createPortfolioAccountDb().findDeletablePortfolioAccount,
        createPortfolioAccountDb().countPortfolioAccountDeletionBlockingData,
        createPortfolioAccountDb().deletePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          confirmationName: 'CTO',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'LINKED_DATA_EXISTS',
    });
    await expect(
      countPortfolioPositionsForAccount(createdAccount.account.id),
    ).resolves.toBe(1);
  });

  it('archives one active portfolio account for a profile', async () => {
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
      throw new Error('Failed to seed account for archive integration test');
    }

    await expect(
      archivePortfolioAccount(
        createPortfolioAccountDb().findAccessiblePortfolioAccount,
        createPortfolioAccountDb().archivePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
        },
      ),
    ).resolves.toEqual({ ok: true });

    await expect(
      createPortfolioAccountDb().listPortfolioAccountsByProfileId(
        user.profileId,
      ),
    ).resolves.toEqual([]);
  });

  it('lists only the accounts that belong to the requested profile', async () => {
    const owner = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const sibling = await seedUser({
      email: 'sibling@example.com',
      name: 'Sibling',
    });

    await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: owner.profileId,
        name: 'PEA principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        institution: 'Boursobank',
        openedAt: '2021-04-12',
      },
    );
    await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: sibling.profileId,
        name: 'CTO secondaire',
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        institution: 'Interactive Brokers',
        openedAt: '2021-04-12',
      },
    );

    await expect(
      createPortfolioAccountDb().listPortfolioAccountsByProfileId(
        owner.profileId,
      ),
    ).resolves.toMatchObject([
      {
        name: 'PEA principal',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      },
    ]);
  });
});
