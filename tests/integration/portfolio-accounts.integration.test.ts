/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { createPortfolioAccount } from '@/lib/portfolio/portfolio-accounts';

import {
  createPortfolioAccountDb,
  disconnectTestDb,
  resetTestAuthState,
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
