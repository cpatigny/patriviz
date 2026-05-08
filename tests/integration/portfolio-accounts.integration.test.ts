/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import {
  archivePortfolioAccount,
  createPortfolioAccount,
  updatePortfolioAccount,
} from '@/lib/portfolio/portfolio-accounts';

import {
  createPortfolioAccountDb,
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioPosition,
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
      },
    );

    if (!createdAccount.ok) {
      throw new Error('Failed to seed account for update integration test');
    }

    await expect(
      updatePortfolioAccount(
        createPortfolioAccountDb().findAccessiblePortfolioAccount,
        createPortfolioAccountDb().countPortfolioAccountLinkedData,
        createPortfolioAccountDb().updatePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          name: '  PEA long terme  ',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          institution: '  Fortuneo  ',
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
        createPortfolioAccountDb().updatePortfolioAccountRecord,
        {
          profileId: user.profileId,
          accountId: createdAccount.account.id,
          name: 'PEA principal',
          kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
          institution: 'Boursobank',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'KIND_LOCKED',
    });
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
      },
    );
    await createPortfolioAccount(
      createPortfolioAccountDb().createPortfolioAccountRecord,
      {
        profileId: sibling.profileId,
        name: 'CTO secondaire',
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        institution: 'Interactive Brokers',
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
