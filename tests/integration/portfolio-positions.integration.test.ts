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
  createPortfolioPosition,
  deletePortfolioPosition,
  updatePortfolioPosition,
} from '@/lib/portfolio/portfolio-positions';

import {
  createPortfolioPositionDb,
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedUser,
} from '../support/test-auth-db';

describe('portfolio position integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('creates a normalized manual position for one profile-owned account', async () => {
    const user = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
    });

    await expect(
      createPortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioAccount,
        createPortfolioPositionDb().createPortfolioPositionRecord,
        {
          profileId: user.profileId,
          accountId: account.id,
          label: '  Air Liquide  ',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          quantity: ' 12.5 ',
          symbol: '  AI  ',
          isin: '  fr0000120073  ',
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      position: {
        label: 'Air Liquide',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
        quantity: '12.5',
        symbol: 'AI',
        isin: 'FR0000120073',
      },
    });
  });

  it('updates one manual position in a profile-owned account', async () => {
    const owner = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      quantity: '10',
      symbol: 'AI',
      isin: 'FR0000120073',
    });

    await expect(
      updatePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().updatePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: position.id,
          label: '  Amundi World  ',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          quantity: ' 8 ',
          symbol: '  CW8  ',
          isin: '  lu1681043599  ',
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      position: {
        label: 'Amundi World',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        quantity: '8',
        symbol: 'CW8',
        isin: 'LU1681043599',
      },
    });
  });

  it('deletes one manual position in a profile-owned account', async () => {
    const owner = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      quantity: '10',
    });

    await expect(
      deletePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().deletePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: position.id,
        },
      ),
    ).resolves.toEqual({ ok: true });

    await expect(
      createPortfolioPositionDb().listPortfolioPositionsByAccountId(account.id),
    ).resolves.toEqual([]);
  });

  it('lists only positions that belong to the requested account', async () => {
    const owner = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const siblingAccount = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'CTO secondaire',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });

    await createPortfolioPosition(
      createPortfolioPositionDb().findAccessiblePortfolioAccount,
      createPortfolioPositionDb().createPortfolioPositionRecord,
      {
        profileId: owner.profileId,
        accountId: account.id,
        label: 'Air Liquide',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
        quantity: '10',
      },
    );
    await createPortfolioPosition(
      createPortfolioPositionDb().findAccessiblePortfolioAccount,
      createPortfolioPositionDb().createPortfolioPositionRecord,
      {
        profileId: owner.profileId,
        accountId: siblingAccount.id,
        label: 'CW8',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        quantity: '5',
      },
    );

    await expect(
      createPortfolioPositionDb().listPortfolioPositionsByAccountId(account.id),
    ).resolves.toMatchObject([
      {
        label: 'Air Liquide',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      },
    ]);
  });
});
